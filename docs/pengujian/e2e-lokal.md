# Uji E2E Lokal

E2E menyetir Chrome lewat CDP; tidak menjalankan engine browser kedua dari
unduhan Playwright (Mac 8 GB). Tidak dijalankan CI. Setiap tes mendapat server
uji dan basis data segarnya sendiri, serta context browser terpisah.

1. `pip install -r requirements-e2e.txt` — **jangan** jalankan `playwright install`.
2. `cd frontend && pnpm build && cd ..` — server uji menyajikan `frontend/dist`.
3. Pada Chrome yang sudah berjalan, buka `chrome://inspect/#remote-debugging`
   dan aktifkan remote debugging. Jalankan
   `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`.
4. Biarkan Chrome di depan saat koneksi dimulai. Jika Chrome menampilkan dialog
   **Allow remote debugging?**, klik **Allow** sebelum batas 90 detik. Izin
   dapat diminta lagi saat proses pytest berikutnya menyambung. Jika tidak
   diterima, seluruh tes berhenti pada setup dengan pesan koneksi CDP gagal;
   ini belum menunjukkan kegagalan UI.

Mode `auto` membaca port dan path WebSocket dari `DevToolsActivePort` pada
profil Chrome yang aktif. Respons HTTP 404 dari `/json/version` pada mode ini
tidak dipakai sebagai pemeriksaan kesiapan. Setelah pengujian, matikan remote
debugging bila tidak diperlukan.

Tes yang gagal menyimpan tangkapan layar dan trace ke `tmp/e2e/<nama-tes>/`;
buka trace dengan `python -m playwright show-trace <berkas.zip>`.
