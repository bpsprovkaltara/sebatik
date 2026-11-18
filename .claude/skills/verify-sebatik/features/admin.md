# Administrasi akun

## Sub-features
Admin membuat akun operator dengan wilayah.

## How to get to it (user POV)
Masuk sebagai admin, buka Pengguna, lalu isi formulir akun fiktif.

## Driving it with pytest-playwright
Jalankan `env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh .venv/bin/python -m pytest tests/e2e/test_e2e_admin.py::test_admin_membuat_operator_kabupaten_lewat_form`.

## Gotchas
Akun dibuat hanya pada fixture uji. Skenario bawaan belum menyimpan screenshot sukses.
