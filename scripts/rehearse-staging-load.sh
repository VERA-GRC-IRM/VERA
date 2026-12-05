#!/usr/bin/env bash
set -euo pipefail

if [[ "${GITHUB_ACTIONS:-}" != true || "${RUNNER_OS:-}" != Linux || "${RUNNER_ENVIRONMENT:-}" != github-hosted ]]; then
  echo "Use a disposable GitHub-hosted Linux runner for this staging rehearsal." >&2
  exit 2
fi

cli=(npx --yes supabase@2.121.0)
lab=$(mktemp -d)
export VERA_STAGING_LAB="$lab"
trap '"${cli[@]}" stop >/dev/null 2>&1 || true' EXIT
mkdir -p quality-report

if ! "${cli[@]}" start --exclude realtime,imgproxy,studio,postgres-meta,logflare,vector,mailpit,edge-runtime,supavisor >"$lab/start.log" 2>&1; then
  echo "Could not start disposable Supabase." >&2
  grep -viE 'key|secret|token|password' "$lab/start.log" | tail -n 15 >&2 || true
  exit 1
fi
"${cli[@]}" db reset --local >"$lab/reset.log" 2>&1
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=127.0.0.1' \
  -addext 'subjectAltName=IP:127.0.0.1' -keyout "$lab/key.pem" -out "$lab/cert.pem" 2>/dev/null
export NODE_EXTRA_CA_CERTS="$lab/cert.pem" SSL_CERT_FILE="$lab/cert.pem"
node scripts/rehearse-staging-load.cjs
