# Login dan peran

## Sub-features
Masuk sebagai peran yang diizinkan; akun nonaktif ditolak.

## How to get to it (user POV)
Buka halaman masuk dan isi username dan sandi fiktif dari `docs/testing.md`.

## Driving it with pytest-playwright
Jalankan `env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh .venv/bin/python -m pytest tests/e2e/test_e2e_peran.py`. Tes memeriksa navigasi peran dan penolakan server untuk akses peran lain.

## Gotchas
Fixture menyimpan status sesi hanya pada direktori pytest sementara; bukti sukses khusus tidak disimpan otomatis.

Login lewat API (`POST /api/v1/auth/login`) memakai `OAuth2PasswordRequestForm`: kirim body form-encoded `username=…&password=…`, bukan JSON (JSON dibalas 422 "Field required"). Token ada di field `access_token`.
