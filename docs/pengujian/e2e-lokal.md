# Uji E2E Lokal

E2E menyetir Chrome yang **sudah terbuka** lewat CDP; tidak ada engine browser
kedua (Mac 8 GB). Tidak dijalankan CI. Setiap tes mendapat server uji dan basis
data segarnya sendiri, serta context browser terpisah (cookie dan localStorage
tidak menyentuh profil Anda).

1. `pip install -r requirements-e2e.txt` — **jangan** jalankan `playwright install`.
2. `cd frontend && pnpm build && cd ..` — server uji menyajikan `frontend/dist`.
3. Di Chrome buka `chrome://inspect/#remote-debugging`, nyalakan sakelarnya.
   Setujui dialog izin saat tes mulai menempel.
4. `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`
   (atau isi `SEBATIK_E2E_CDP` dengan alamat CDP langsung).
5. **Matikan kembali sakelarnya.** Selama menyala, proses lokal mana pun dapat
   mengendalikan Chrome Anda sepenuhnya.

Tes yang gagal menyimpan tangkapan layar dan trace ke `tmp/e2e/<nama-tes>/`;
buka trace dengan `python -m playwright show-trace <berkas.zip>`.
