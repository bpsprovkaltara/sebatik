#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON="$ROOT_DIR/.venv-sebatik/bin/python"
BACKEND_PID=""
FRONTEND_PID=""

hentikan_proses() {
  local pid
  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done

  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [[ -n "$pid" ]]; then
      wait "$pid" 2>/dev/null || true
    fi
  done
}

trap hentikan_proses INT TERM EXIT

[[ -x "$PYTHON" ]] || {
  echo "Python virtual environment tidak ditemukan: $PYTHON" >&2
  exit 1
}
command -v pnpm >/dev/null || {
  echo "pnpm tidak ditemukan di PATH." >&2
  exit 1
}

cd "$ROOT_DIR"
"$PYTHON" -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

(cd frontend && PORT=5173 pnpm dev -- --strictPort) &
FRONTEND_PID=$!

echo "SEBATIK dev server aktif di http://localhost:5173"
echo "Tekan Ctrl-C untuk menghentikan backend dan frontend."

while true; do
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    wait "$BACKEND_PID"
    exit $?
  fi
  if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
    wait "$FRONTEND_PID"
    exit $?
  fi
  sleep 1
done
