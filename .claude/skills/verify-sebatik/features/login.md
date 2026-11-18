# Login dan peran

## Sub-features
Masuk sebagai peran yang diizinkan; akun nonaktif ditolak.

## How to get to it (user POV)
Buka halaman masuk dan isi username dan sandi fiktif dari `docs/testing.md`.

## Driving it with pytest-playwright
Jalankan `env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh .venv/bin/python -m pytest tests/e2e/test_e2e_peran.py`. Tes memeriksa navigasi peran dan penolakan server untuk akses peran lain.

## Gotchas
Fixture menyimpan status sesi hanya pada direktori pytest sementara; bukti sukses khusus tidak disimpan otomatis.
