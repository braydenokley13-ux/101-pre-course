#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-4100}"
BASE_URL="http://127.0.0.1:${PORT}"
LOG_FILE="/tmp/bow-smoke-dev.log"

npm run dev -- --port "${PORT}" >"${LOG_FILE}" 2>&1 &
DEV_PID=$!

cleanup() {
  if kill -0 "${DEV_PID}" >/dev/null 2>&1; then
    kill "${DEV_PID}" >/dev/null 2>&1 || true
    wait "${DEV_PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT

for _ in $(seq 1 60); do
  if curl -fsS "${BASE_URL}/" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

curl -fsS "${BASE_URL}/" >/dev/null
BASE_URL="${BASE_URL}" node scripts/smoke.mjs
