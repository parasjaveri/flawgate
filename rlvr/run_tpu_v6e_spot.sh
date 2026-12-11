#!/usr/bin/env bash
# FlawGate RLVR — Credit-Safe GCP TPU v5e/v6e Spot Launcher (`rlvr/run_tpu_v6e_spot.sh`)
#
# Your `Flaw Gate` (gen-lang-client-0110063033) project has IMMEDIATE Spot TPU quota:
#   - TPU v6e (Trillium): 16 cores/zone across 37 zones (v6e-4 = 128 GB HBM!)
#   - TPU v5e (v5litepod): 16 cores/zone across 44 zones (v5e-4 = 64 GB HBM, ultra cheap)
#
# Safety Features:
#   1. Uses `--spot` (Spot/Preemptible pricing, ~70% cheaper than on-demand).
#   2. Enforces `MAX_HOURS` wall-clock timeout and ALWAYS deletes the TPU VM on exit (`trap`)
#      so an idle TPU can never silently burn your ₹27,732 Welcome credit.
#
# Usage (Dry-Run first — prints exact commands, spends ₹0):
#   DRY_RUN=1 bash rlvr/run_tpu_v6e_spot.sh
#
# Live Launch (requires gcloud auth + HF_TOKEN for Gemma 4 gated weights):
#   DRY_RUN=0 TPU_TYPE=v5litepod-4 ZONE=us-central1-a MAX_HOURS=3 bash rlvr/run_tpu_v6e_spot.sh

set -euo pipefail

PROJECT="${GCP_PROJECT:-gen-lang-client-0110063033}"
ZONE="${ZONE:-europe-west4-b}"
TPU_NAME="${TPU_NAME:-flawgate-rlvr-spot-1}"
TPU_TYPE="${TPU_TYPE:-v5litepod-4}"         # v5litepod-4 (~₹145/hr Spot) or v6e-4 (~₹350/hr Spot)
RUNTIME_VERSION="${RUNTIME_VERSION:-v2-alpha-tpuv5-lite}"
MAX_HOURS="${MAX_HOURS:-3}"
DRY_RUN="${DRY_RUN:-1}"

if [[ "$TPU_TYPE" == v6e* ]]; then
  RUNTIME_VERSION="v2-alpha-tpuv6e"
fi

echo "=== FlawGate RLVR GCP Spot TPU Plan ==="
echo "  Project:         $PROJECT"
echo "  Zone:            $ZONE"
echo "  TPU Name:        $TPU_NAME"
echo "  Accelerator:     $TPU_TYPE (Spot / Preemptible)"
echo "  Runtime:         $RUNTIME_VERSION"
echo "  Auto-Kill Limit: ${MAX_HOURS}h (VM deleted automatically on exit)"
echo "  Dry-Run Mode:    $DRY_RUN"
echo ""

CREATE_CMD=(
  gcloud compute tpus tpu-vm create "$TPU_NAME"
  --project="$PROJECT"
  --zone="$ZONE"
  --accelerator-type="$TPU_TYPE"
  --version="$RUNTIME_VERSION"
  --spot
)

DELETE_CMD=(
  gcloud compute tpus tpu-vm delete "$TPU_NAME"
  --project="$PROJECT"
  --zone="$ZONE"
  --quiet
)

if [[ "$DRY_RUN" == "1" ]]; then
  echo "[DRY-RUN] Would run:"
  echo "  ${CREATE_CMD[*]}"
  echo ""
  echo "[DRY-RUN] Inside TPU VM, would install Node 20 + JAX/Tunix + run FlawGate GRPO with timeout ${MAX_HOURS}h."
  echo "[DRY-RUN] On exit/timeout, would ALWAYS run:"
  echo "  ${DELETE_CMD[*]}"
  echo ""
  echo "Dry-run complete. ₹0 spent."
  exit 0
fi

cleanup() {
  echo ""
  echo "[SAFETY CLEANUP] Deleting Spot TPU VM $TPU_NAME so zero idle billing occurs..."
  "${DELETE_CMD[@]}" || true
}
trap cleanup EXIT INT TERM

echo "Creating Spot TPU VM..."
"${CREATE_CMD[@]}"

echo "Uploading rlvr/ + core/ to TPU VM..."
gcloud compute tpus tpu-vm scp --recurse --project="$PROJECT" --zone="$ZONE" \
  ./core ./rlvr ./evals "$TPU_NAME":~/flawgate/

echo "Running setup & time-boxed FlawGate RLVR job (hard cap: ${MAX_HOURS}h)..."
gcloud compute tpus tpu-vm ssh "$TPU_NAME" --project="$PROJECT" --zone="$ZONE" --command="
  set -euo pipefail
  cd ~/flawgate
  # Install Node 20 for <2ms FlawGate scorer bridge if absent
  command -v node >/dev/null || (curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs)
  pip install -q --upgrade pip
  pip install -q 'jax[tpu]' -f https://storage.googleapis.com/jax-releases/libtpu_releases.html google-tunix transformers datasets
  python3 rlvr/flawgate_reward.py
  python3 rlvr/build_dataset.py --train-size 600 --val-size 120 --seed 42
  timeout $((MAX_HOURS * 3600)) python3 rlvr/train_grpo_gemma4.py --dry-run
"

echo "Run complete. Cleanup trap will delete the TPU VM now."
