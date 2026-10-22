# Uji E2E Lokal

E2E lokal memakai Chromium headless dengan profil terisolasi. Tidak dijalankan
CI. Setiap tes mendapat server uji dan basis data segarnya sendiri, serta
context browser terpisah.

1. `pip install -r requirements-e2e.txt` dan
   `PLAYWRIGHT_SKIP_BROWSER_GC=1 python -m playwright install chromium` bila
   Chromium Playwright belum tersedia. Variabel tersebut menjaga cache build
   browser yang mungkin dipakai proyek lain.
2. `cd frontend && bun run build && cd ..` — server uji menyajikan `frontend/dist`.
3. Jalankan `SEBATIK_E2E_BROWSER=chromium-headless python -m pytest tests/e2e -v`.

Mode CDP ke Chrome pengguna tetap tersedia hanya bila diminta eksplisit:
aktifkan remote debugging di `chrome://inspect/#remote-debugging`, lalu jalankan
`SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`. Terima dialog **Allow
remote debugging?** saat koneksi dimulai. Mode `auto` membaca port dan path
WebSocket dari `DevToolsActivePort` pada profil Chrome aktif. Matikan remote
debugging setelahnya.

Tes yang gagal menyimpan tangkapan layar dan trace ke `tmp/e2e/<nama-tes>/`;
buka trace dengan `python -m playwright show-trace <berkas.zip>`.

## Regresi visual

Jalankan seluruh tangkapan portal terhadap gambar acuan lokal:

```sh
SEBATIK_E2E_BROWSER=chromium-headless python -m pytest tests/e2e/test_e2e_visual.py
```

Saat tampilan baru sudah disetujui, perbarui gambar acuan secara eksplisit:

```sh
SEBATIK_E2E_BROWSER=chromium-headless SEBATIK_E2E_UPDATE_VISUAL=1 python -m pytest tests/e2e/test_e2e_visual.py
```

Gambar acuan berada di `tmp/e2e/visual/acuan/` dan selisih yang melampaui
toleransi 0,75% piksel di `tmp/e2e/visual/selisih/`; keduanya diabaikan Git.
Tes memakai dunia data segar, ukuran desktop dan ponsel, reduced motion,
serta waktu tetap agar tahun pada kaki halaman tidak mengubah gambar secara
tak sengaja.
