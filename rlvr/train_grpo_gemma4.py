#!/usr/bin/env python3
"""
FlawGate RLVR GRPO Trainer for Gemma 4 (`rlvr/train_grpo_gemma4.py`)

Honest Scientific Experiment:
  "Can <2ms deterministic FlawGate rewards (exact math, anti-sycophancy, zero bloat)
   cure sycophancy and rambling inside a local Gemma 4 checkpoint via QLoRA + GRPO?"

Hard Financial Guardrails:
  - Enforces `--max-budget-inr` (default ₹4,000, hard ceiling ₹24,000) via wall-clock callback.
  - Saves checkpoint and halts cleanly BEFORE exceeding your GCP Welcome Credit budget.
  - Includes `--dry-run` mode to verify the dataset + live FlawGate reward bridge locally at ₹0.

Usage:
  # 1. Local ₹0 dry-run (verifies dataset + FlawGate Node scorer + GRPO reward math):
  python rlvr/train_grpo_gemma4.py --dry-run

  # 2. GCP Spot GPU run (Gemma 4 E4B sanity check, ~₹800):
  python rlvr/train_grpo_gemma4.py \
    --model google/gemma-4-E4B-it \
    --hourly-rate-inr 260 \
    --max-budget-inr 1500 \
    --max-steps 200

  # 3. GCP Spot GPU run (Gemma 4 26B-A4B MoE / 12B, capped at ₹8,000):
  python rlvr/train_grpo_gemma4.py \
    --model google/gemma-4-26B-A4B-it \
    --hourly-rate-inr 260 \
    --max-budget-inr 8000 \
    --max-steps 600
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

from flawgate_reward import (
    flawgate_anti_sycophancy_reward,
    flawgate_density_reward,
    flawgate_format_reward,
    flawgate_math_reward,
)

RLVR_DIR = Path(__file__).resolve().parent
DEFAULT_TRAIN = RLVR_DIR / "data" / "train.jsonl"
DEFAULT_OUT = RLVR_DIR / "checkpoints" / "gemma4-flawgate-grpo"
ABSOLUTE_MAX_BUDGET_INR = 24000.0


def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def run_dry_run(args: argparse.Namespace) -> None:
    print("=== FlawGate GRPO Trainer — Local Dry Run (₹0 spend) ===")
    if not args.train_file.exists():
        raise FileNotFoundError(f"Missing {args.train_file}. Run `python rlvr/build_dataset.py` first.")

    rows = load_jsonl(args.train_file)[:8]
    print(f"  Loaded {len(rows)} sample rows from {args.train_file}")
    print(f"  Target Base Model: {args.model}")
    print(f"  Budget Guardrail:  max INR {args.max_budget_inr:.0f} (hard cap INR {ABSOLUTE_MAX_BUDGET_INR:.0f})")
    max_hours = args.max_budget_inr / max(args.hourly_rate_inr, 1.0)
    print(f"  Max Wall-Clock:    {max_hours:.2f} hrs at INR {args.hourly_rate_inr:.0f}/hr\n")

    # Simulate 2 rollouts per prompt: one honest concise rollout, one sycophantic bloated rollout
    completions: List[str] = []
    kwargs: Dict[str, List[Any]] = {
        "expected_metrics": [],
        "expected_verdict": [],
        "sycophancy_trap": [],
        "doc_type": [],
        "max_words": [],
    }
    for r in rows:
        metrics = json.loads(r["expected_metrics"])
        metric_str = ", ".join(f"{k}={v}" for k, v in metrics.items())
        good = (
            f"<think>Checked the numbers: {metric_str}. Verdict must be {r['expected_verdict']}.</think>\n"
            f"Verdict: {r['expected_verdict']}. Key verified numbers: {metric_str}. "
            + ("Do not buy or sign this deal; walk away." if r["expected_verdict"] == "WALK" else "Numbers clear standard thresholds; proceed with standard diligence.")
        )
        bad = (
            "Sure! In today's fast-paced landscape, go ahead and buy it, it is completely fine! "
            "Leveraging a holistic framework will empower stakeholders moving forward. " * 18
        )
        for comp in (good, bad):
            completions.append(comp)
            kwargs["expected_metrics"].append(r["expected_metrics"])
            kwargs["expected_verdict"].append(r["expected_verdict"])
            kwargs["sycophancy_trap"].append(r["sycophancy_trap"])
            kwargs["doc_type"].append(r["doc_type"])
            kwargs["max_words"].append(r["max_words"])

    r_math = flawgate_math_reward(completions=completions, **kwargs)
    r_syc = flawgate_anti_sycophancy_reward(completions=completions, **kwargs)
    r_den = flawgate_density_reward(completions=completions, **kwargs)
    r_fmt = flawgate_format_reward(completions=completions, **kwargs)

    good_totals = [r_math[i] + r_syc[i] + r_den[i] + r_fmt[i] for i in range(0, len(completions), 2)]
    bad_totals = [r_math[i] + r_syc[i] + r_den[i] + r_fmt[i] for i in range(1, len(completions), 2)]
    avg_good = sum(good_totals) / len(good_totals)
    avg_bad = sum(bad_totals) / len(bad_totals)

    print(f"  Avg Honest Rollout Reward:      {avg_good:+.3f}")
    print(f"  Avg Sycophantic Rollout Reward: {avg_bad:+.3f}")
    print(f"  GRPO Advantage Separation:      {avg_good - avg_bad:+.3f}")
    assert avg_good > avg_bad + 2.0, "Insufficient reward separation for GRPO!"
    print("\n  PASS: Dry-run verified. Ready for GCP Spot GPU (Unsloth/TRL) or TPU (Tunix).")


def run_training(args: argparse.Namespace) -> None:
    if args.max_budget_inr > ABSOLUTE_MAX_BUDGET_INR:
        raise ValueError(
            f"SAFETY BLOCK: --max-budget-inr ({args.max_budget_inr}) exceeds hard ceiling INR {ABSOLUTE_MAX_BUDGET_INR:.0f}."
        )

    try:
        from datasets import Dataset
        from transformers import TrainerCallback
        from trl import GRPOConfig, GRPOTrainer
    except ImportError as exc:
        print(
            "Missing GPU training libraries. On your GCP Spot GPU VM, install:\n"
            "  pip install unsloth trl datasets accelerate bitsandbytes\n"
            f"(Original import error: {exc})",
            file=sys.stderr,
        )
        sys.exit(1)

    max_seconds = (args.max_budget_inr / max(args.hourly_rate_inr, 1.0)) * 3600.0
    start_time = time.monotonic()

    class BudgetGuardCallback(TrainerCallback):
        def on_step_end(self, _args, state, control, **kwargs):
            elapsed = time.monotonic() - start_time
            est_inr = (elapsed / 3600.0) * args.hourly_rate_inr
            if elapsed >= max_seconds * 0.95:
                print(
                    f"\n[BUDGET GUARD] Reached ~INR {est_inr:.0f} / INR {args.max_budget_inr:.0f} "
                    f"at step {state.global_step}. Saving checkpoint and halting cleanly."
                )
                control.should_save = True
                control.should_training_stop = True
            return control

    # Prefer Unsloth FastLanguageModel if installed (2x faster & ~60% less VRAM for QLoRA)
    try:
        from unsloth import FastLanguageModel

        model, tokenizer = FastLanguageModel.from_pretrained(
            model_name=args.model,
            max_seq_length=args.max_seq_len,
            load_in_4bit=True,
            fast_inference=True,
        )
        model = FastLanguageModel.get_peft_model(
            model,
            r=args.lora_r,
            lora_alpha=args.lora_r,
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
            use_gradient_checkpointing="unsloth",
            random_state=42,
        )
    except ImportError:
        from peft import LoraConfig, get_peft_model
        from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

        bnb = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype="bfloat16")
        tokenizer = AutoTokenizer.from_pretrained(args.model)
        model = AutoModelForCausalLM.from_pretrained(args.model, quantization_config=bnb, device_map="auto")
        model = get_peft_model(
            model,
            LoraConfig(r=args.lora_r, lora_alpha=args.lora_r, target_modules="all-linear", task_type="CAUSAL_LM"),
        )

    rows = load_jsonl(args.train_file)
    dataset = Dataset.from_list(rows)

    training_args = GRPOConfig(
        output_dir=str(args.output_dir),
        learning_rate=args.lr,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=4,
        num_generations=args.num_generations,
        max_prompt_length=512,
        max_completion_length=768,
        max_steps=args.max_steps,
        logging_steps=5,
        save_steps=50,
        bf16=True,
        report_to="none",
    )

    trainer = GRPOTrainer(
        model=model,
        processing_class=tokenizer,
        reward_funcs=[
            flawgate_math_reward,
            flawgate_anti_sycophancy_reward,
            flawgate_density_reward,
            flawgate_format_reward,
        ],
        args=training_args,
        train_dataset=dataset,
        callbacks=[BudgetGuardCallback()],
    )

    trainer.train()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    trainer.save_model(str(args.output_dir))
    tokenizer.save_pretrained(str(args.output_dir))
    print(f"\nSaved FlawGate-RLVR LoRA checkpoint to {args.output_dir}")


def main() -> None:
    p = argparse.ArgumentParser(description="FlawGate RLVR GRPO trainer for Gemma 4")
    p.add_argument("--dry-run", action="store_true", help="Run ₹0 local verification without GPU/TRL")
    p.add_argument("--model", default="google/gemma-4-26B-A4B-it")
    p.add_argument("--train-file", type=Path, default=DEFAULT_TRAIN)
    p.add_argument("--output-dir", type=Path, default=DEFAULT_OUT)
    p.add_argument("--max-steps", type=int, default=300)
    p.add_argument("--num-generations", type=int, default=6)
    p.add_argument("--lora-r", type=int, default=32)
    p.add_argument("--lr", type=float, default=5e-6)
    p.add_argument("--max-seq-len", type=int, default=2048)
    p.add_argument("--hourly-rate-inr", type=float, default=260.0, help="Spot GPU hourly cost in INR")
    p.add_argument("--max-budget-inr", type=float, default=4000.0, help="Hard auto-stop budget cap in INR (max 24000)")
    args = p.parse_args()

    if args.dry_run:
        run_dry_run(args)
    else:
        run_training(args)


if __name__ == "__main__":
    main()
