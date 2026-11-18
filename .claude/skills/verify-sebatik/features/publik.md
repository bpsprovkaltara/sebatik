# Penjelajahan data publik

## Sub-features
Pengunjung mempertahankan konteks tahun dan wilayah saat berpindah dari analitik.

## How to get to it (user POV)
Buka portal publik, pilih tahun dan wilayah, lalu pindah ke analitik dan kembali.

## Driving it with pytest-playwright
Jalankan `env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh .venv/bin/python -m pytest tests/e2e/test_e2e_publik.py::test_konteks_tahun_dan_wilayah_bertahan_saat_kembali_dari_analitik`.

## Gotchas
Data berasal dari seed uji, bukan data kantor; skenario bawaan belum menyimpan screenshot sukses.
