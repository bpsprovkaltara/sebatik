# Usulan operator

## Sub-features
Operator mengirim nilai dan bukti untuk diverifikasi.

## How to get to it (user POV)
Masuk sebagai operator, buka Input satuan, isi indikator, tahun, nilai, sumber, dan bukti fiktif.

## Driving it with pytest-playwright
Jalankan `scripts/verify-sebatik.sh`. Tes memeriksa konfirmasi pengiriman dan `usulan_nilai` di SQLite disposable; screenshot, ARIA, dan ringkasan DB ada di `test-results/verify/usulan/`.

## Gotchas
Gunakan PDF fiktif dari fixture; jangan gunakan dokumen kantor. DB sementara dihapus saat helper selesai.
