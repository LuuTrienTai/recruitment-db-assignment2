#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: '$1' is required but not installed." >&2
    exit 1
  fi
}

require_cmd docker
require_cmd python3
require_cmd npm

if [ ! -f .env ]; then
  echo "[1/5] Creating .env from .env.example..."
  cp .env.example .env
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

echo "[2/5] Starting MySQL 8.4 container..."
docker compose up -d --wait db

dbsql() {
  docker compose exec -T db sh -c \
    'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
}

TABLE_COUNT=$(docker compose exec -T db sh -c \
  'mysql -N -s -uroot -p"$MYSQL_ROOT_PASSWORD" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '\''$MYSQL_DATABASE'\'';"' 2>/dev/null || echo "0")

if [ "${TABLE_COUNT:-0}" = "0" ]; then
  echo "[3/5] Empty database detected — loading schema, triggers, seed, procedures, and functions..."
  for f in \
    database/schema/01_schema.sql \
    database/triggers/m2_job_category_no_self_parent.sql \
    database/seeds/01_seed.sql \
    database/triggers/m4_application_count.sql \
    database/triggers/m4_business_constraint.sql \
    database/procedures/m2_search_jobs.sql \
    database/procedures/m3_job_crud.sql \
    database/procedures/m6_change_job_status.sql \
    database/procedures/m5_application_report.sql \
    database/functions/m1_candidate_acceptance_rate.sql \
    database/functions/m5_recruitment_budget.sql
  do
    echo "  -> $f"
    dbsql < "$f"
  done
else
  echo "[3/5] Database already initialized ($TABLE_COUNT tables), skipping SQL import."
fi

if [ ! -x backend/.venv/bin/uvicorn ]; then
  echo "[4/5] Setting up Python virtual environment and backend dependencies..."
  python3 -m venv backend/.venv
  backend/.venv/bin/python -m pip install -r backend/requirements.txt
else
  echo "[4/5] Backend virtual environment ready."
fi

if [ ! -d frontend/node_modules ]; then
  echo "[5/5] Installing frontend dependencies..."
  (cd frontend && npm ci)
else
  echo "[5/5] Frontend dependencies ready."
fi

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "Stopping Backend and Frontend..."
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null || true
  [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null || true
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  echo "Done. (MySQL container is still running; run 'docker compose stop db' if you want to stop it too.)"
}

trap cleanup EXIT INT TERM

(cd backend && .venv/bin/python -m uvicorn app.main:app --reload) &
BACKEND_PID=$!

(cd frontend && npm run dev) &
FRONTEND_PID=$!

echo ""
echo "=========================================="
echo " TalentHub is running!"
echo " - Website:    http://localhost:5173"
echo " - API Health: http://localhost:8000/api/health/db"
echo " - Swagger UI: http://localhost:8000/docs"
echo " Press Ctrl+C to stop Backend & Frontend."
echo "=========================================="
echo ""

wait "$BACKEND_PID" "$FRONTEND_PID"
