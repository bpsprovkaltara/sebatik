# Uji E2E Lokal

E2E menyetir Chrome lewat CDP; tidak menjalankan engine browser kedua dari
unduhan Playwright (Mac 8 GB). Tidak dijalankan CI. Setiap tes mendapat server
uji dan basis data segarnya sendiri, serta context browser terpisah.

1. `pip install -r requirements-e2e.txt` — **jangan** jalankan `playwright install`.
2. `cd frontend && pnpm build && cd ..` — server uji menyajikan `frontend/dist`.
3. Nyalakan Chrome untuk CDP. Dua cara, tergantung dukungan Playwright:

   - **Profil sementara (terbukti jalan, Playwright 1.62):** protokol sakelar
     `chrome://inspect` (Chrome M144+) belum didukung `connect_over_cdp`
     (playwright#40027), jadi pakai flag klasik pada profil terpisah:
     ```bash
     "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
       --user-data-dir=/tmp/sebatik-e2e-profil --remote-debugging-port=9223 \
       --no-first-run --no-default-browser-check about:blank &
     SEBATIK_E2E_CDP=http://127.0.0.1:9223 python -m pytest tests/e2e -v
     ```
     Matikan instance itu setelah selesai; ia bukan profil Anda.
   - **Sakelar `chrome://inspect` (auto):** hanya setelah Playwright Python
     mendukung protokol M144+ — `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`.
     Selama sakelar menyala, proses lokal mana pun dapat mengendalikan Chrome
     Anda sepenuhnya; matikan kembali setelah selesai.

Tes yang gagal menyimpan tangkapan layar dan trace ke `tmp/e2e/<nama-tes>/`;
buka trace dengan `python -m playwright show-trace <berkas.zip>`.
