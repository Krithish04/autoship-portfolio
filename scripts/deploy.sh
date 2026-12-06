#!/usr/bin/env bash
set -euo pipefail

# Deploy a new image tag via Docker Compose and record the previous tag for rollback.
# Usage: ./scripts/deploy.sh <image> <new_tag>

IMAGE="${1:?Usage: deploy.sh <image> <new_tag>}"
NEW_TAG="${2:?Usage: deploy.sh <image> <new_tag>}"
DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${DEPLOY_DIR}/.env.deploy"
PREV_FILE="${DEPLOY_DIR}/.previous-tag"

cd "${DEPLOY_DIR}"

# Save the currently running tag before overwriting .env.deploy
if [ -f "${ENV_FILE}" ]; then
  CURRENT_TAG="$(grep -E '^APP_TAG=' "${ENV_FILE}" | cut -d'=' -f2- || true)"
  if [ -n "${CURRENT_TAG}" ] && [ "${CURRENT_TAG}" != "${NEW_TAG}" ]; then
    echo "${CURRENT_TAG}" > "${PREV_FILE}"
  fi
fi

# Log in to GHCR if a token is provided (needed for private packages)
if [ -n "${GHCR_TOKEN:-}" ] && [ -n "${GHCR_USER:-}" ]; then
  echo "${GHCR_TOKEN}" | docker login ghcr.io -u "${GHCR_USER}" --password-stdin
fi

cat > "${ENV_FILE}" <<EOF
APP_IMAGE=${IMAGE}
APP_TAG=${NEW_TAG}
EOF

echo "Pulling ${IMAGE}:${NEW_TAG}..."
docker compose --env-file "${ENV_FILE}" pull app

echo "Starting app and monitoring stack..."
docker compose --env-file "${ENV_FILE}" up -d --remove-orphans
