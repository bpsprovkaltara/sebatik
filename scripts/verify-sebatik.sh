#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python_bin=${SEBATIK_VERIFY_PYTHON:-.venv/bin/python}
if [ ! -x "$python_bin" ]; then echo "Python uji tidak ditemukan: $python_bin" >&2; exit 1; fi
scratch=$(mktemp -d "${TMPDIR:-/tmp}/verify-sebatik.XXXXXXXX")
cleanup() { rm -rf -- "$scratch"; }
trap cleanup EXIT
trap 'exit 130' HUP INT TERM
(cd frontend && bun run build)
env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh "$python_bin" -m pytest \
  --basetemp "$scratch/pytest" tests/e2e/test_verify_sebatik.py
