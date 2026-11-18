---
name: verify-sebatik
description: Verifikasi UI SEBATIK dan efek database uji dengan pytest dan Chromium headless; gunakan untuk perubahan alur peran, usulan, atau tampilan portal.
---

# Verifikasi SEBATIK

Baca `docs/testing.md` untuk prasyarat dan akun fiktif, lalu pilih fitur dari `features/README.md`. Jalankan dari worktree milik sesi sendiri. Siapkan `.venv` berisi `requirements-e2e.txt`, dependensi frontend via `bun install --frozen-lockfile`, dan browser `PLAYWRIGHT_SKIP_BROWSER_GC=1 .venv/bin/python -m playwright install chromium`.

## Launch dan doctor

Jalankan `scripts/verify-sebatik.sh` dari root. Helper membangun frontend, memakai fixture `tests/e2e/conftest.py` untuk membuat SQLite disposable dari migrasi dan benih, lalu menyalakan Uvicorn milik tes di port loopback bebas. Fixture memeriksa `/api/v1/health` sebelum memberi akses UI. Helper menolak Python uji yang tidak ada; `SEBATIK_VERIFY_PYTHON` boleh menunjuk interpreter lain yang memiliki dependensi E2E.

## Drive

Helper mengosongkan `SEBATIK_E2E_CDP`, melewati Chrome pemilik, dan menjalankan pytest melalui `scripts/browser-slot.sh`. Tes masuk sebagai operator fiktif, mengisi usulan dan PDF fiktif lewat UI, lalu memeriksa pesan sukses dan baris SQLite yang dibuat. Untuk alur lain gunakan perintah pada peta fitur; setiap perintah browser harus memakai browser slot dan `env -u SEBATIK_E2E_CDP`.

## Evidence

`test-results/verify/usulan/screenshot.png`, `aria.yml`, dan `db.json` mencatat hasil UI serta status, wilayah, dan nilai pada DB uji. Periksa bahwa ketiganya ada setelah helper selesai. Direktori ini diabaikan Git. Alur lain memakai bukti failure bawaan pytest di `tmp/e2e/`; jangan klaim screenshot sukses untuk alur yang belum menyimpannya.

## Cleanup dan helpers

Fixture menutup browser dan server yang dibuatnya. Helper menghapus direktori sementara pytest miliknya setelah selesai, termasuk salinan database dan berkas bukti fiktif; hasil di `test-results/verify/` tetap ada. Jangan memakai DB dev atau server sesi lain. Jangan membunuh proses berdasarkan nama. Jika proses dihentikan paksa, periksa proses dan direktori run tersebut sebelum membersihkan.

Gunakan `/maintain-verification-skill` untuk menjaga peta tetap sesuai aplikasi.
