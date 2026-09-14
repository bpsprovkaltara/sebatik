# Peluncur Pengembangan macOS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menjalankan backend FastAPI dan frontend Vite SEBATIK dengan satu perintah pada macOS.

**Architecture:** Skrip Bash di root repositori memulai Uvicorn dan Vite sebagai proses anak, menyimpan PID keduanya, dan memakai trap untuk menghentikan keduanya secara bersih. README hanya menambahkan instruksi penggunaan macOS; konfigurasi backend dan Vite tidak berubah.

**Tech Stack:** Bash, Python/Uvicorn, pnpm/Vite.

## Global Constraints

- Nama peluncur adalah tepat `run-dev-mac.sh` di root repositori.
- Backend berjalan dengan `.venv-sebatik/bin/python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload`.
- Frontend berjalan dengan `PORT=5173 pnpm dev -- --strictPort` dari `frontend/`.
- Skrip tidak memasang dependensi, tidak memulai database, dan tidak menjadi daemon.
- `Ctrl-C`, `TERM`, kegagalan backend, atau kegagalan frontend tidak boleh meninggalkan proses pasangannya.

---

### Task 1: Peluncur Bash dan dokumentasi macOS

**Files:**
- Create: `run-dev-mac.sh`
- Modify: `README.md: Menjalankan aplikasi`
- Test: pemeriksaan proses manual pada port 8000 dan 5173

**Interfaces:**
- Consumes: `.venv-sebatik/bin/python`, `pnpm` pada `PATH`, backend di `backend.app.main:app`, dan skrip Vite `frontend/package.json`.
- Produces: perintah `./run-dev-mac.sh` yang menjalankan kedua server dan mengembalikan status gagal bila salah satunya berhenti secara tak normal.

- [ ] **Step 1: Buat pemeriksaan gagal untuk prasyarat dan terminasi pasangan proses**

Jalankan setelah skrip dibuat, sebelum implementasi trap lengkap:

```sh
PATH=/usr/bin:/bin ./run-dev-mac.sh
```

Expected: FAIL dengan pesan bahwa `.venv-sebatik/bin/python` atau `pnpm` tidak ditemukan, tanpa memulai proses latar belakang.

Setelah kedua server hidup, tekan `Ctrl-C`, lalu jalankan:

```sh
lsof -nP -iTCP:8000 -sTCP:LISTEN
lsof -nP -iTCP:5173 -sTCP:LISTEN
```

Expected: kedua perintah tidak menampilkan listener dari peluncur.

- [ ] **Step 2: Tulis `run-dev-mac.sh`**

```bash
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
```

Lalu beri izin eksekusi:

```sh
chmod +x run-dev-mac.sh
```

- [ ] **Step 3: Tambahkan instruksi README**

Tambahkan setelah instruksi peluncur PowerShell:

```markdown
### macOS (mode pengembangan)

Jalankan sekali untuk memberi izin eksekusi, lalu gunakan peluncur:

```sh
chmod +x run-dev-mac.sh
./run-dev-mac.sh
```

Frontend pengembangan tersedia di `http://localhost:5173`. Tekan `Ctrl-C`
untuk menghentikan backend dan frontend sekaligus.
```

- [ ] **Step 4: Verifikasi skrip dan kedua server**

Jalankan:

```sh
bash -n run-dev-mac.sh
./run-dev-mac.sh
```

Di terminal lain, jalankan:

```sh
curl --fail http://localhost:8000/api/docs
curl --fail http://localhost:5173
```

Expected: kedua `curl` berhasil. Tekan `Ctrl-C` pada terminal peluncur lalu
periksa port seperti pada Step 1; tidak ada listener pada port 8000 maupun
5173.

- [ ] **Step 5: Tinjau perubahan tanpa commit**

```sh
git diff --check
git diff -- run-dev-mac.sh README.md
```

Expected: tidak ada galat whitespace dan diff hanya mencakup peluncur serta
instruksi macOS. Jangan membuat commit kecuali diminta pengguna.
