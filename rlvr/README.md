# FlawGate RLVR (`rlvr/`) — Deterministic Code Rewards for GRPO

> **Honest Thesis:** Can `<2ms` deterministic code verifiers (exact multi-currency math, anti-sycophancy trap detection, and zero-bloat density scoring) cure yes-man flattery and rambling *inside* a local Gemma 4 checkpoint via GRPO, without hurting general benchmarks?

Zero hype. Zero Chinese base weights. Zero train/test leakage.

## Architecture

| File | Role |
| :--- | :--- |
| `rlvr/scorer.mjs` | Persistent Node JSONL worker wrapping FlawGate's exact JS engine (~1,900+ rollouts/sec, `~0.5ms/rollout`). |
| `rlvr/flawgate_reward.py` | Drop-in Python GRPO reward callables (`flawgate_math_reward`, `flawgate_anti_sycophancy_reward`, `flawgate_density_reward`, `flawgate_format_reward`) compatible with **Unsloth / TRL (`GRPOTrainer`)** and **Google Tunix (TPU)**. |
| `rlvr/build_dataset.py` | Parametric generator creating randomized train/val splits (`rlvr/data/train.jsonl`, `val.jsonl`) verified deterministically with **zero overlap** against the 31 held-out cases in `evals/cases.json` and `evals/adversarial.json`. |
| `rlvr/train_grpo_gemma4.py` | QLoRA + GRPO trainer for **Gemma 4 (`E4B` / `12B` / `26B-A4B`)** on GPU (Unsloth/TRL) with hard wall-clock & INR budget kill switch (`--max-budget-inr`, hard ceiling ₹24,000) and ₹0 `--dry-run` mode. |
| `rlvr/train_grpo_gemma4_tpu.py` | Native **Google Tunix (JAX / TPU)** GRPO trainer wired directly to FlawGate's `<2ms` verifier for Spot TPU v5e/v6e (`europe-west4-b`). |
| `rlvr/eval_tpu_vllm.sh` | Self-hosted **Spot TPU v6e-4 vLLM-TPU** leaderboard runner (serves Gemma 4 / gpt-oss locally on the TPU, runs the 31-case benchmark, pulls back JSON receipts, and auto-deletes the TPU on exit). |

## Quickstart (₹0 Local Verification)

```bash
# 1. Verify the Python <-> Node <2ms reward bridge (~2,000 rollouts/sec)
python rlvr/flawgate_reward.py

# 2. Generate 600 train / 120 val zero-contamination prompts
python rlvr/build_dataset.py --train-size 600 --val-size 120 --seed 42

# 3. Verify GRPO advantage separation locally (₹0, no GPU needed)
python rlvr/train_grpo_gemma4.py --dry-run
```

## Running on GCP Spot GPU / TPU (Credit-Safe)

1. **Always start with a ₹800 dry-run on `google/gemma-4-E4B-it`** (200 steps) to confirm the GRPO reward curve rises before scaling to `google/gemma-4-26B-A4B-it`.
2. **Never use `generativelanguage.googleapis.com` (`AIza...`) keys** inside GCP credit projects; AI Studio bills directly to your card.
3. **Evaluate honestly on the 31 held-out leaderboard cases** via local Ollama/vLLM and `evals/leaderboard-runner.mjs --live --provider ollama` (₹0) to compare base Gemma 4 vs `Gemma 4 + FlawGate-RLVR`.
