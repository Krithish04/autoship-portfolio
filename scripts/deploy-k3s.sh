#!/usr/bin/env bash
set -euo pipefail

# Stretch: Deploy to a single-node k3s cluster with rolling updates and automatic rollback.
# Usage: ./scripts/deploy-k3s.sh <image> <new_tag>

IMAGE="${1:?Usage: deploy-k3s.sh <image> <new_tag>}"
NEW_TAG="${2:?Usage: deploy-k3s.sh <image> <new_tag>}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

kubectl apply -f "${REPO_ROOT}/infra/k8s/service.yaml"
kubectl apply -f "${REPO_ROOT}/infra/k8s/deployment.yaml"

echo "Rolling out ${IMAGE}:${NEW_TAG}..."
kubectl set image deployment/autoship-app app="${IMAGE}:${NEW_TAG}"

if ! kubectl rollout status deployment/autoship-app --timeout=120s; then
  echo "Rollout failed or readiness probe did not pass. Rolling back..."
  kubectl rollout undo deployment/autoship-app
  kubectl rollout status deployment/autoship-app --timeout=120s
  exit 1
fi

echo "k3s rollout of ${IMAGE}:${NEW_TAG} succeeded."
