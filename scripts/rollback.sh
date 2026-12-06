#!/usr/bin/env bash
set -euo pipefail

# Roll back to the previous known-good image tag saved by deploy.sh.
# Usage: ./scripts/rollback.sh <image> [health_url]

IMAGE="${1:?Usage: rollback.sh <image> [health_url]}"
HEALTH_URL="${2:-http://localhost:80/api/health}"
DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${DEPLOY_DIR}/.env.deploy"
PREV_FILE="${DEPLOY_DIR}/.previous-tag"

if [ ! -f "${PREV_FILE}" ]; then
  echo "No .previous-tag file found; cannot roll back automatically."
  exit 1
fi

PREV_TAG="$(tr -d '[:space:]' < "${PREV_FILE}")"
if [ -z "${PREV_TAG}" ]; then
  echo ".previous-tag is empty; cannot roll back automatically."
  exit 1
fi

echo "Rolling back to ${IMAGE}:${PREV_TAG}..."
cat > "${ENV_FILE}" <<EOF
APP_IMAGE=${IMAGE}
APP_TAG=${PREV_TAG}
EOF

cd "${DEPLOY_DIR}"
docker compose --env-file "${ENV_FILE}" up -d --remove-orphans app

"${DEPLOY_DIR}/scripts/verify.sh" "${PREV_TAG}" "${HEALTH_URL}"
echo "Rollback to ${PREV_TAG} succeeded."
