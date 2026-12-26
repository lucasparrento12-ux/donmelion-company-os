#!/usr/bin/env bash
# Sobe API, worker e web compilados num banco novo (nada existente é apagado) e percorre o sistema pelo navegador.
# Precisa de PostgreSQL, Redis, portas 3000 e 4000 livres, e do Playwright. Uso: tests/e2e/rodar.sh [pasta das capturas]
set -euo pipefail
cd "$(dirname "$0")/../.."; OUT=$(realpath "${1:-.}"); ADMIN=${TEST_ADMIN_DATABASE_URL:-postgresql://donmelion:dev@localhost:5432/postgres}; DB=dm_e2e_$(date +%s)
psql "$ADMIN" -qc "CREATE DATABASE $DB"; export DATABASE_URL="${ADMIN%/*}/$DB" APP_ENCRYPTION_KEY=$(openssl rand -hex 32) SETUP_TOKEN=$(openssl rand -hex 16) APP_URL=http://localhost:3000 API_PORT=4000
redis-server --port 6399 --bind 127.0.0.1 --save '' --appendonly no >/dev/null & P1=$!; export REDIS_URL=redis://127.0.0.1:6399
(cd packages/db && npx prisma migrate deploy >/dev/null 2>&1)
cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/
node apps/api/dist/main.js >"$OUT/api.log" 2>&1 & P2=$!; node apps/worker/dist/main.js >"$OUT/worker.log" 2>&1 & P3=$!; PORT=3000 HOSTNAME=127.0.0.1 node apps/web/.next/standalone/apps/web/server.js >"$OUT/web.log" 2>&1 & P4=$!
trap 'kill $P2 $P3 $P4 $P1 2>/dev/null || true' EXIT
for _ in $(seq 40); do curl -sf localhost:3000/api/v1/health >/dev/null && break; sleep .5; done
NODE_PATH=${NODE_PATH:-$(npm root -g)} node tests/e2e/uso.cjs "$OUT"
