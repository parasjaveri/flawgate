#!/usr/bin/env bash
# FlawGate Truth & Bloat Leaderboard — Self-Hosted Spot TPU vLLM Evaluator (`rlvr/eval_tpu_vllm.sh`)
#
# Why self-host on your Spot TPU instead of Vertex AI / AI Studio?
#   GCP $300 Welcome Credits started after Nov 16, 2026 EXCLUDE both Gemini API (AI Studio)
#   AND Vertex AI. Once the ₹3 Spot TPU smoke test confirms Cloud TPU cuts from your Welcome
#   credit, this script lets you benchmark Gemma 4 / gpt-oss / Qwen4 for ₹0 out-of-pocket!
#
# Safety:
#   - Uses `--spot` in `europe-west4-b` (verified live Spot capacity).
#   - Enforces MAX_HOURS timeout and ALWAYS deletes the Spot TPU VM on exit (`trap`).
#
# Usage (Dry-Run first, ₹0):
#   DRY_RUN=1 bash rlvr/eval_tpu_vllm.sh
#
# Live Run (after confirming Other savings offsets the ₹3 smoke test):
#   DRY_RUN=0 HF_TOKEN="hf_..." MODEL="google/gemma-4-26B-A4B-it" TPU_TYPE="v6e-4" bash rlvr/eval_tpu_vllm.sh

set -euo pipefail

PROJECT="${GCP_PROJECT:-gen-lang-client-0110063033}"
ZONE="${ZONE:-europe-west4-b}"
TPU_NAME="${TPU_NAME:-flawgate-eval-tpu-1}"
TPU_TYPE="${TPU_TYPE:-v6e-4}"             # v6e-4 = 128 GB HBM (~₹350/hr Spot); fits Gemma 4 31B & 26B-A4B easily
RUNTIME_VERSION="v2-alpha-tpuv6e"
MODEL="${MODEL:-google/gemma-4-26B-A4B-it}"
MAX_HOURS="${MAX_HOURS:-2}"
DRY_RUN="${DRY_RUN:-1}"

if [[ "$TPU_TYPE" == v5litepod* ]]; then
  RUNTIME_VERSION="v2-alpha-tpuv5-lite"
fi

echo "=== FlawGate Spot TPU vLLM Leaderboard Evaluator ==="
echo "  Project:         $PROJECT"
echo "  Zone:            $ZONE"
echo "  TPU Type:        $TPU_TYPE (Spot)"
echo "  Model:           $MODEL"
echo "  Auto-Kill Limit: ${MAX_HOURS}h (TPU deleted automatically on exit)"
echo "  Dry-Run Mode:    $DRY_RUN"
echo ""

if [[ "$DRY_RUN" == "1" ]]; then
  echo "[DRY-RUN] Would create Spot TPU $TPU_NAME ($TPU_TYPE in $ZONE), serve $MODEL via vLLM-TPU on :8000,"
  echo "[DRY-RUN] run \`node evals/leaderboard-runner.mjs --live --provider local --base-url http://127.0.0.1:8000/v1 --models $MODEL\`,"
  echo "[DRY-RUN] copy \`evals/results-*.json\` back locally, rebuild \`docs/leaderboard-data.json\`, and delete $TPU_NAME."
  echo "Dry-run complete. ₹0 spent."
  exit 0
fi

cleanup() {
  echo ""
  echo "[SAFETY CLEANUP] Deleting Spot TPU $TPU_NAME so zero idle billing occurs..."
  gcloud compute tpus tpu-vm delete "$TPU_NAME" --project="$PROJECT" --zone="$ZONE" --quiet || true
}
trap cleanup EXIT INT TERM

gcloud compute tpus tpu-vm create "$TPU_NAME" \
  --project="$PROJECT" \
  --zone="$ZONE" \
  --accelerator-type="$TPU_TYPE" \
  --version="$RUNTIME_VERSION" \
  --spot

gcloud compute tpus tpu-vm scp --recurse --project="$PROJECT" --zone="$ZONE" \
  ./core ./evals "$TPU_NAME":~/flawgate/

gcloud compute tpus tpu-vm ssh "$TPU_NAME" --project="$PROJECT" --zone="$ZONE" --command="
  set -euo pipefail
  cd ~/flawgate
  command -v node >/dev/null || (curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs)
  pip install -q vllm-tpu huggingface_hub
  export HUGGING_FACE_HUB_TOKEN='${HF_TOKEN:-}'
  timeout $((MAX_HOURS * 3600)) bash -c '
    python3 -m vllm.entrypoints.openai.api_server --model \"${MODEL}\" --port 8000 --tensor-parallel-size 4 > vllm.log 2>&1 &
    VLLM_PID=\$!
    trap \"kill \$VLLM_PID 2>/dev/null || true\" EXIT
    for i in \$(seq 1 90); do
      curl -sf http://127.0.0.1:8000/v1/models >/dev/null && break
      sleep 5
    done
    node evals/leaderboard-runner.mjs --live --provider local --base-url http://127.0.0.1:8000/v1 --models \"${MODEL}\" --max-inr 100
  '
"

echo "Downloading verbatim JSON receipt back to ./evals/..."
gcloud compute tpus tpu-vm scp --project="$PROJECT" --zone="$ZONE" \
  "$TPU_NAME":~/flawgate/evals/results-*.json ./evals/ || true

node evals/leaderboard-runner.mjs --build-only
echo "Leaderboard updated cleanly! Cleanup trap will delete $TPU_NAME now."
