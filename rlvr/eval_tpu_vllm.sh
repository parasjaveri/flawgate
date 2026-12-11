#!/usr/bin/env bash
# FlawGate Truth & Bloat Leaderboard â€” Self-Hosted Spot TPU vLLM Evaluator (`rlvr/eval_tpu_vllm.sh`)
#
# Uses official `vllm-tpu` (Python 3.12 + uv) on a GCP Spot TPU v6e-4 (128 GB HBM)
# to benchmark ungated Apache 2.0 `google/gemma-4-26B-A4B-it` across all 31 FlawGate cases.
#
# Safety:
#   - Uses `--spot` with automatic zone fallback (europe-west4-b -> us-east5-a -> asia-east1-c -> us-central1-a).
#   - Hard wall-clock timeout (MAX_MINUTES, default 90 min = 1.5h, ~â‚¹500 worst-case).
#   - `trap cleanup EXIT INT TERM` ALWAYS deletes the Spot TPU VM on exit or error.
#
# Usage:
#   DRY_RUN=0 MODEL="google/gemma-4-26B-A4B-it" MAX_MINUTES=90 bash rlvr/eval_tpu_vllm.sh

set -euo pipefail

PROJECT="${GCP_PROJECT:-gen-lang-client-0110063033}"
ZONES_CSV="${ZONES_CSV:-europe-west4-b,us-east5-a,asia-east1-c,us-central1-a}"
TPU_NAME="${TPU_NAME:-flawgate-eval-tpu-1}"
TPU_TYPE="${TPU_TYPE:-v6e-4}"             # v6e-4 = 4 Trillium chips = 128 GB HBM (~â‚¹350/hr Spot)
RUNTIME_VERSION="v2-alpha-tpuv6e"
MODEL="${MODEL:-google/gemma-4-26B-A4B-it}"
MAX_MINUTES="${MAX_MINUTES:-90}"
DRY_RUN="${DRY_RUN:-1}"
CREATED_ZONE=""

if [[ "$TPU_TYPE" == v5litepod* ]]; then
  RUNTIME_VERSION="v2-alpha-tpuv5-lite"
fi

echo "=== FlawGate Spot TPU vLLM Leaderboard Evaluator ==="
echo "  Project:         $PROJECT"
echo "  Candidate Zones: $ZONES_CSV"
echo "  TPU Type:        $TPU_TYPE (Spot)"
echo "  Model:           $MODEL"
echo "  Hard Time Cap:   ${MAX_MINUTES} minutes (TPU auto-deleted on exit)"
echo "  Dry-Run Mode:    $DRY_RUN"
echo ""

if [[ "$DRY_RUN" == "1" ]]; then
  echo "[DRY-RUN] Would create Spot TPU $TPU_NAME ($TPU_TYPE), serve $MODEL via vllm-tpu on :8000,"
  echo "[DRY-RUN] run 31-case FlawGate Truth & Bloat eval, save JSON receipt, and delete $TPU_NAME."
  echo "Dry-run complete. â‚¹0 spent."
  exit 0
fi

cleanup() {
  if [[ -n "$CREATED_ZONE" ]]; then
    echo ""
    echo "[SAFETY CLEANUP] Deleting Spot TPU $TPU_NAME in $CREATED_ZONE so zero idle billing occurs..."
    gcloud compute tpus tpu-vm delete "$TPU_NAME" --project="$PROJECT" --zone="$CREATED_ZONE" --quiet || true
  fi
}
trap cleanup EXIT INT TERM

IFS=',' read -ra ZONES <<< "$ZONES_CSV"
for z in "${ZONES[@]}"; do
  echo "Attempting Spot $TPU_TYPE creation in zone $z..."
  if gcloud compute tpus tpu-vm create "$TPU_NAME" \
      --project="$PROJECT" \
      --zone="$z" \
      --accelerator-type="$TPU_TYPE" \
      --version="$RUNTIME_VERSION" \
      --spot; then
    CREATED_ZONE="$z"
    echo "SUCCESS: Created Spot TPU $TPU_NAME in $CREATED_ZONE"
    break
  else
    echo "Zone $z unavailable or stocked out, trying next zone..."
  fi
done

if [[ -z "$CREATED_ZONE" ]]; then
  echo "ERROR: Could not allocate Spot $TPU_TYPE in any candidate zone ($ZONES_CSV)."
  exit 1
fi

echo "Uploading core/ and evals/ to Spot TPU..."
gcloud compute tpus tpu-vm scp --recurse --project="$PROJECT" --zone="$CREATED_ZONE" \
  ./core ./evals "$TPU_NAME":~/flawgate/

TIMEOUT_SEC=$((MAX_MINUTES * 60))
echo "Installing uv + vllm-tpu + Node 20 and running 31-case eval (hard cap: ${MAX_MINUTES}m)..."
gcloud compute tpus tpu-vm ssh "$TPU_NAME" --project="$PROJECT" --zone="$CREATED_ZONE" --command="
  set -euo pipefail
  cd ~/flawgate

  # 1. Node 20+ for FlawGate runner
  if ! command -v node >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - >/dev/null
    sudo apt-get install -y -qq nodejs >/dev/null
  fi

  # 2. Fast Python 3.12 + vllm-tpu via uv
  if ! command -v uv >/dev/null 2>&1; then
    curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null
  fi
  export PATH=\"\$HOME/.local/bin:\$PATH\"
  uv venv ~/vllm_env --python 3.12 --clear
  source ~/vllm_env/bin/activate
  uv pip install vllm-tpu

  # 3. Serve model and run FlawGate 31-case benchmark inside hard wall-clock timeout
  timeout ${TIMEOUT_SEC} bash -c '
    set -euo pipefail
    source ~/vllm_env/bin/activate
    cd ~/flawgate
    vllm serve \"${MODEL}\" \
      --tensor-parallel-size 4 \
      --dtype bfloat16 \
      --max-model-len 8192 \
      --port 8000 > ~/vllm.log 2>&1 &
    VLLM_PID=\$!
    trap \"kill \$VLLM_PID 2>/dev/null || true\" EXIT

    echo \"Waiting for vLLM-TPU server to load ${MODEL} (up to 15 min for download + XLA compile)...\"
    READY=0
    for i in \$(seq 1 180); do
      if curl -sf http://127.0.0.1:8000/v1/models >/dev/null 2>&1; then
        READY=1
        echo \"vLLM-TPU server READY after \$((i * 5))s!\"
        break
      fi
      if ! kill -0 \$VLLM_PID 2>/dev/null; then
        echo \"vLLM process exited early! Last 40 lines of ~/vllm.log:\"
        tail -n 40 ~/vllm.log
        exit 1
      fi
      sleep 5
    done
    if [[ \"\$READY\" != \"1\" ]]; then
      echo \"Timed out waiting for vLLM-TPU. Last 40 lines of ~/vllm.log:\"
      tail -n 40 ~/vllm.log
      exit 1
    fi

    node evals/leaderboard-runner.mjs --live \
      --provider local \
      --base-url http://127.0.0.1:8000/v1 \
      --models \"${MODEL}\" \
      --sleep-ms 100 \
      --max-inr 100
  '
"

echo "Copying verbatim JSON receipt back from TPU VM..."
mkdir -p ./evals
gcloud compute tpus tpu-vm scp --project="$PROJECT" --zone="$CREATED_ZONE" \
  "$TPU_NAME":~/flawgate/evals/results-google_gemma*.json ./evals/ || true

echo "=== Saved Receipt Summary ==="
ls -lh ./evals/results-google_gemma*.json || true
node evals/leaderboard-runner.mjs --build-only || true
echo "DONE! Cleanup trap will delete Spot TPU $TPU_NAME ($CREATED_ZONE) right now."
