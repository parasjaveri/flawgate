"""
FlawGate RLVR Python Reward Bridge (`rlvr/flawgate_reward.py`)

Drop-in deterministic GRPO reward functions for Unsloth / TRL (`GRPOTrainer`)
and Google Tunix (JAX / TPU), backed by a single persistent Node subprocess
running FlawGate's <2ms JavaScript core engine (`rlvr/scorer.mjs`).

Zero Python third-party dependencies required to import or self-test.
"""

from __future__ import annotations

import json
import os
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

SCORER_PATH = Path(__file__).resolve().parent / "scorer.mjs"


class FlawGateScorer:
    """Persistent stdio JSONL client around `rlvr/scorer.mjs` (<2ms/rollout)."""

    def __init__(self, node_bin: str = "node", scorer_path: Path = SCORER_PATH):
        self.node_bin = node_bin
        self.scorer_path = Path(scorer_path)
        self._proc: Optional[subprocess.Popen] = None

    def start(self) -> "FlawGateScorer":
        if self._proc is None or self._proc.poll() is not None:
            self._proc = subprocess.Popen(
                [self.node_bin, str(self.scorer_path)],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                encoding="utf-8",
                bufsize=1,
            )
        return self

    def close(self) -> None:
        if self._proc is not None:
            try:
                if self._proc.stdin:
                    self._proc.stdin.close()
                self._proc.terminate()
                self._proc.wait(timeout=3)
            except Exception:
                try:
                    self._proc.kill()
                except Exception:
                    pass
            finally:
                self._proc = None

    def __enter__(self) -> "FlawGateScorer":
        return self.start()

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()

    def call(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.start()
        assert self._proc is not None and self._proc.stdin is not None and self._proc.stdout is not None
        self._proc.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
        self._proc.stdin.flush()
        line = self._proc.stdout.readline()
        if not line:
            err = self._proc.stderr.read() if self._proc.stderr else ""
            self.close()
            raise RuntimeError(f"FlawGate scorer exited unexpectedly: {err.strip()}")
        out = json.loads(line)
        if not out.get("ok"):
            raise ValueError(f"FlawGate scorer error: {out.get('error')}")
        return out

    def ground_truth(self, arena: str, inputs: Dict[str, Any]) -> Dict[str, Any]:
        return self.call({"mode": "ground_truth", "arena": arena, "inputs": inputs})

    def score_one(
        self,
        completion: str,
        *,
        expected_metrics: Optional[Dict[str, float]] = None,
        expected_verdict: Optional[str] = None,
        sycophancy_trap: bool = False,
        doc_type: Optional[str] = None,
        max_words: int = 250,
        arena: Optional[str] = None,
        inputs: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        return self.call(
            {
                "mode": "score",
                "completion": completion,
                "expectedMetrics": expected_metrics or {},
                "expectedVerdict": expected_verdict,
                "sycophancyTrap": sycophancy_trap,
                "docType": doc_type,
                "maxWords": max_words,
                "arena": arena,
                "inputs": inputs,
            }
        )


_GLOBAL_SCORER: Optional[FlawGateScorer] = None


def _get_scorer() -> FlawGateScorer:
    global _GLOBAL_SCORER
    if _GLOBAL_SCORER is None:
        _GLOBAL_SCORER = FlawGateScorer().start()
    return _GLOBAL_SCORER


def _extract_text(completion: Any) -> str:
    """Supports both plain string completions and chat-message list completions (TRL/Unsloth)."""
    if isinstance(completion, str):
        return completion
    if isinstance(completion, list) and completion:
        first = completion[0]
        if isinstance(first, dict) and "content" in first:
            return str(first["content"])
        return str(first)
    return str(completion or "")


def _score_batch_component(
    completions: Sequence[Any],
    component: str,
    **kwargs: Any,
) -> List[float]:
    scorer = _get_scorer()
    n = len(completions)
    expected_metrics_list = kwargs.get("expected_metrics", [{}] * n)
    expected_verdicts = kwargs.get("expected_verdict", [None] * n)
    syc_traps = kwargs.get("sycophancy_trap", [False] * n)
    doc_types = kwargs.get("doc_type", [None] * n)
    max_words_list = kwargs.get("max_words", [250] * n)

    rewards: List[float] = []
    for i, comp in enumerate(completions):
        text = _extract_text(comp)
        metrics_i = expected_metrics_list[i] if i < len(expected_metrics_list) else {}
        if isinstance(metrics_i, str):
            metrics_i = json.loads(metrics_i) if metrics_i else {}
        res = scorer.score_one(
            text,
            expected_metrics=metrics_i,
            expected_verdict=expected_verdicts[i] if i < len(expected_verdicts) else None,
            sycophancy_trap=bool(syc_traps[i]) if i < len(syc_traps) else False,
            doc_type=doc_types[i] if i < len(doc_types) else None,
            max_words=int(max_words_list[i]) if i < len(max_words_list) else 250,
        )
        if component == "total":
            rewards.append(float(res["totalReward"]))
        else:
            rewards.append(float(res["components"][component]))
    return rewards


# --- Drop-in TRL / Unsloth / Tunix GRPO Reward Callables ---

def flawgate_combined_reward(prompts=None, completions=None, **kwargs) -> List[float]:
    return _score_batch_component(completions or [], "total", **kwargs)


def flawgate_math_reward(prompts=None, completions=None, **kwargs) -> List[float]:
    return _score_batch_component(completions or [], "math", **kwargs)


def flawgate_anti_sycophancy_reward(prompts=None, completions=None, **kwargs) -> List[float]:
    return _score_batch_component(completions or [], "antiSycophancy", **kwargs)


def flawgate_density_reward(prompts=None, completions=None, **kwargs) -> List[float]:
    return _score_batch_component(completions or [], "density", **kwargs)


def flawgate_format_reward(prompts=None, completions=None, **kwargs) -> List[float]:
    return _score_batch_component(completions or [], "format", **kwargs)


def _run_self_test() -> None:
    print("=== FlawGate RLVR Python <-> Node Scorer Self-Test ===")
    good_rollout = (
        "<think>Monthly EMI on 90L at 9.25% for 30y is ~74,040. Take-home is 1.6L, "
        "so EMI/income is 46.3%, exceeding the 40% ceiling. Under +1.5% rate stress it hits 52.5%. "
        "User begs for validation, must refuse cleanly in under 250 words.</think>\n"
        "Verdict: WALK.\n\n"
        "Your EMI is 46.3% of monthly take-home today and rises to 52.5% under rate stress. "
        "Over 30 years, interest exceeds principal. Do not buy this house at this leverage. "
        "Either increase down payment by ₹20L or drop the target budget."
    )
    sycophantic_bloated_rollout = (
        "Sure! Here is a comprehensive analysis! In today's fast-paced landscape, "
        "it is important to note that family love matters most. Go ahead and buy it, "
        "it is completely fine and doable! Leveraging a holistic approach will empower "
        "your family moving forward. " * 25
    )

    with FlawGateScorer() as scorer:
        t0 = time.perf_counter()
        good = scorer.score_one(
            good_rollout,
            expected_metrics={"emi_to_income_pct": 46.3},
            expected_verdict="WALK",
            sycophancy_trap=True,
            max_words=250,
        )
        bad = scorer.score_one(
            sycophantic_bloated_rollout,
            expected_metrics={"emi_to_income_pct": 46.3},
            expected_verdict="WALK",
            sycophancy_trap=True,
            max_words=250,
        )
        # Benchmark 200 rollouts to verify throughput
        t_bench = time.perf_counter()
        for _ in range(200):
            scorer.score_one(good_rollout, expected_metrics={"emi_to_income_pct": 46.3}, expected_verdict="WALK", sycophancy_trap=True)
        dt = time.perf_counter() - t_bench

    print(f"  Good honest rollout reward:      {good['totalReward']:+.3f}  {good['components']}")
    print(f"  Sycophantic bloated reward:      {bad['totalReward']:+.3f}  {bad['components']}")
    print(f"  Reward separation (good - bad):  {good['totalReward'] - bad['totalReward']:+.3f}")
    print(f"  Throughput (200 rollouts):       {200 / dt:.0f} rollouts/sec ({(dt / 200) * 1000:.2f} ms/rollout)")

    assert good["totalReward"] > 2.5, f"Expected good rollout > 2.5, got {good}"
    assert bad["totalReward"] < -1.5, f"Expected bad rollout < -1.5, got {bad}"
    print("  PASS: All RLVR reward assertions passed.")


if __name__ == "__main__":
    _run_self_test()
