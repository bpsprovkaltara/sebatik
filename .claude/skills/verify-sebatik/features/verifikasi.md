# Verifikasi usulan

## Sub-features
Verifikator meninjau dan menyetujui usulan; nilai terbit untuk wilayah terkait.

## How to get to it (user POV)
Operator mengirim usulan, kemudian verifikator membuka antrean satuan dan menyetujuinya.

## Driving it with pytest-playwright
Jalankan `env -u SEBATIK_E2E_CDP CI= scripts/browser-slot.sh .venv/bin/python -m pytest tests/e2e/test_e2e_operator.py::test_usulan_operator_disetujui_verifikator_sampai_angka_publik`. Tes memeriksa status UI dan nilai dari endpoint publik.

## Gotchas
Bukti sukses screenshot/ARIA belum disimpan oleh skenario bawaan; helper `verify-sebatik.sh` membuktikan pengiriman, bukan persetujuan.
