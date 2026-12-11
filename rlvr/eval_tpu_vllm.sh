#!/usr/bin/env bash
# FlawGate Truth & Bloat Leaderboard ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Self-Hosted Spot TPU vLLM Evaluator (`rlvr/eval_tpu_vllm.sh`)
#
# Uses official `vllm-tpu` (Python 3.12 + uv) on a 128 GB HBM GCP Spot TPU:
#   1) Tries TPU v6e-4 (Trillium, 4x32 GB = 128 GB HBM, TP=4) across live v6e zones
#   2) Falls back to TPU v5litepod-8 (v5e, 8x16 GB = 128 GB HBM, TP=8, ~ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹240/hr Spot) in europe-west4-b etc.
#
# Safety:
#   - Strictly `--spot` pricing.
#   - Hard wall-clock timeout (MAX_MINUTES, default 90m).
#   - `trap cleanup EXIT INT TERM` ALWAYS deletes the Spot TPU VM on exit or error.

set -euo pipefail

PROJECT="${GCP_PROJECT:-gen-lang-client-0110063033}"
TPU_NAME="${TPU_NAME:-flawgate-eval-tpu-1}"
MODEL="${MODEL:-google/gemma-4-26B-A4B-it}"
MAX_MINUTES="${MAX_MINUTES:-90}"
DRY_RUN="${DRY_RUN:-1}"

# Candidate pairs: "zone:accelerator_type:runtime_version:tp_size"
CANDIDATES_CSV="${CANDIDATES_CSV:-us-east5-a:v5p-8:v2-alpha-tpuv5:4,us-central1-a:v5p-8:v2-alpha-tpuv5:4,europe-west4-b:v5p-8:v2-alpha-tpuv5:4,europe-west4-a:v5p-8:v2-alpha-tpuv5:4,europe-west4-b:v5litepod-4:v2-alpha-tpuv5-lite:4}"

CREATED_ZONE=""
ACTIVE_TYPE=""
ACTIVE_TP="4"

echo "=== FlawGate Spot TPU vLLM Leaderboard Evaluator ==="
echo "  Project:       $PROJECT"
echo "  Model:         $MODEL"
echo "  Hard Time Cap: ${MAX_MINUTES} minutes (TPU auto-deleted on exit)"
echo "  Dry-Run Mode:  $DRY_RUN"
echo ""

if [[ "$DRY_RUN" == "1" ]]; then
  echo "[DRY-RUN] Candidates: $CANDIDATES_CSV"
  echo "Dry-run complete. ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹0 spent."
  exit 0
fi

cleanup() {
  if [[ -n "$CREATED_ZONE" ]]; then
    echo ""
    echo "[SAFETY CLEANUP] Deleting Spot TPU $TPU_NAME ($ACTIVE_TYPE) in $CREATED_ZONE so zero idle billing occurs..."
    gcloud compute tpus tpu-vm delete "$TPU_NAME" --project="$PROJECT" --zone="$CREATED_ZONE" --quiet || true
  fi
}
trap cleanup EXIT INT TERM

IFS=',' read -ra CANDIDATES <<< "$CANDIDATES_CSV"
for entry in "${CANDIDATES[@]}"; do
  IFS=':' read -r z atype rver tpsz <<< "$entry"
  echo "Attempting Spot $atype (TP=$tpsz) in zone $z..."
  if gcloud compute tpus tpu-vm create "$TPU_NAME" \
      --project="$PROJECT" \
      --zone="$z" \
      --accelerator-type="$atype" \
      --version="$rver" \
      --spot; then
    CREATED_ZONE="$z"
    ACTIVE_TYPE="$atype"
    ACTIVE_TP="$tpsz"
    echo "SUCCESS: Created Spot TPU $TPU_NAME ($ACTIVE_TYPE, TP=$ACTIVE_TP) in $CREATED_ZONE"
    break
  else
    echo "  -> $atype in $z unavailable, trying next..."
  fi
done

if [[ -z "$CREATED_ZONE" ]]; then
  echo "ERROR: Could not allocate Spot TPU in any candidate zone."
  exit 1
fi

echo "Uploading core/ and evals/ to Spot TPU..."
gcloud compute tpus tpu-vm scp --recurse --project="$PROJECT" --zone="$CREATED_ZONE" \
  ./core ./evals "$TPU_NAME":~/flawgate/

TIMEOUT_SEC=$((MAX_MINUTES * 60))
echo "Installing uv + vllm-tpu + Node 20 and running 31-case eval (TP=$ACTIVE_TP, hard cap: ${MAX_MINUTES}m)..."
gcloud compute tpus tpu-vm ssh "$TPU_NAME" --project="$PROJECT" --zone="$CREATED_ZONE" --command="
  set -euo pipefail
  cd ~/flawgate

  if ! command -v node >/dev/null 2>&1; then
    curl -fsSL https://nodejs.org/dist/v20.19.0/node-v20.19.0-linux-x64.tar.xz | tar -xJ -C \$HOME
  fi
  export PATH=\"\$HOME/node-v20.19.0-linux-x64/bin:\$HOME/.local/bin:\$PATH\"

  if ! command -v uv >/dev/null 2>&1; then
    curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null
  fi
  uv venv ~/vllm_env --python 3.12 --clear
  source ~/vllm_env/bin/activate
  uv pip install vllm-tpu

  timeout ${TIMEOUT_SEC} bash -c '
    set -euo pipefail
    export PATH=\"\$HOME/node-v20.19.0-linux-x64/bin:\$HOME/.local/bin:\$PATH\"
    source ~/vllm_env/bin/activate
    cd ~/flawgate
    EXTRA_FLAGS=\"\"
    HELP_OUT=\$(vllm serve --help 2>&1 || true)
    if [[ \"\$HELP_OUT\" == *\"--language-model-only\"* ]]; then
      EXTRA_FLAGS=\"--language-model-only\"
    fi
    vllm serve \"${MODEL}\" \
      --tensor-parallel-size ${ACTIVE_TP} \
      --dtype bfloat16 \
      --max-model-len 8192 \
      --max-num-seqs 16 \
      \$EXTRA_FLAGS \
      --port 8000 > ~/vllm.log 2>&1 &
    VLLM_PID=\$!
    trap \"kill \$VLLM_PID 2>/dev/null || true\" EXIT

    echo \"Waiting for vLLM-TPU server to load ${MODEL} (up to 25 min for download + XLA compile)...\"
    READY=0
    for i in \$(seq 1 300); do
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
