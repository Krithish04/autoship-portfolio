#!/usr/bin/env bash
set -euo pipefail

# Poll /api/health up to 10 times, 6 seconds apart, checking HTTP 200 and version.
# Usage: ./scripts/verify.sh <expected_version> [health_url]

EXPECTED_VERSION="${1:?Usage: verify.sh <expected_version> [health_url]}"
HEALTH_URL="${2:-http://localhost:80/api/health}"
MAX_ATTEMPTS=10
SLEEP_SECONDS=6

for attempt in $(seq 1 "${MAX_ATTEMPTS}"); do
  echo "Health check attempt ${attempt}/${MAX_ATTEMPTS}: ${HEALTH_URL}"

  RESPONSE_FILE="$(mktemp)"
  HTTP_CODE="$(curl -sS -o "${RESPONSE_FILE}" -w "%{http_code}" "${HEALTH_URL}" || echo "000")"
  BODY="$(cat "${RESPONSE_FILE}")"
  rm -f "${RESPONSE_FILE}"

  if [ "${HTTP_CODE}" = "200" ] && echo "${BODY}" | grep -q "\"version\":\"${EXPECTED_VERSION}\""; then
    echo "Verified: HTTP 200 with version=${EXPECTED_VERSION}"
    exit 0
  fi

  echo "Not ready yet (HTTP ${HTTP_CODE}, body=${BODY})"
  if [ "${attempt}" -lt "${MAX_ATTEMPTS}" ]; then
    sleep "${SLEEP_SECONDS}"
  fi
done

echo "Health verification failed after ${MAX_ATTEMPTS} attempts."
exit 1
