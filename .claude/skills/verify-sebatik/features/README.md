# Peta fitur

Prasyarat dan akun: [docs/testing.md](../../../../docs/testing.md). Semua browser memakai `env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh .venv/bin/python -m pytest ...` di worktree sendiri. Helper utama membuktikan satu usulan dan DB; fitur lain menggunakan skenario E2E repo dan belum menyimpan bukti sukses secara otomatis.

- [Login dan peran](login.md)
- [Usulan operator](usulan.md)
- [Verifikasi usulan](verifikasi.md)
- [Administrasi akun](admin.md)
- [Penjelajahan data publik](publik.md)
