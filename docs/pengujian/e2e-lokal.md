# Uji E2E Lokal

E2E memakai Chromium headless dengan profil terisolasi. Setiap tes mendapat
server uji di port bebas dan basis data segarnya sendiri, serta context browser
terpisah. Smoke matriks peran (`test_e2e_peran.py`) memakai satu server per
modul dan `storageState` hasil login sekali per akun uji.

Job CI `e2e` menjalankan folder ini pada setiap PR kecuali regresi visual, dan
mengunggah artefak `e2e-trace` (isi `tmp/e2e/`) bila gagal.

1. `pip install -r requirements-e2e.txt` dan
   `PLAYWRIGHT_SKIP_BROWSER_GC=1 python -m playwright install chromium` bila
   Chromium Playwright belum tersedia. Variabel tersebut menjaga cache build
   browser yang mungkin dipakai proyek lain.
2. `cd frontend && bun run build && cd ..` — server uji menyajikan `frontend/dist`.
3. Jalankan `scripts/browser-slot.sh python -m pytest tests/e2e -v`. Folder
   ini hanya dikoleksi bila ditunjuk eksplisit; `python -m pytest` biasa dan
   job CI `backend` melewatinya.

Semua lane browser (`tests/e2e`, regresi visual, mode CDP) berjalan lewat
`scripts/browser-slot.sh`, yang mengambil satu browser slot mesin
(`TESTING.md` §5e) dan langsung menjalankan perintah bila `CI` terpasang.
Slot yang sedang dipakai membuat perintah menunggu, lalu keluar dengan kode
75 tanpa menyalakan browser. Di lokal, `with-browser-slot` harus ada di
`PATH` (`python3 ../../setup/machine-sync.py apply --only local-bin-links`).
Lane ini memakai satu proses pytest dengan satu browser per sesi dan satu
context per tes; jangan menambahkan xdist. Sub-agent tidak menjalankan lane
ini; gate menjalankannya sekali.

Mode CDP ke Chrome pengguna tetap tersedia hanya bila diminta eksplisit:
aktifkan remote debugging di `chrome://inspect/#remote-debugging`, lalu jalankan
`SEBATIK_E2E_CDP=auto scripts/browser-slot.sh python -m pytest tests/e2e -v`. Terima dialog **Allow
remote debugging?** saat koneksi dimulai. Mode `auto` membaca port dan path
WebSocket dari `DevToolsActivePort` pada profil Chrome aktif. Matikan remote
debugging setelahnya.

Tes yang gagal menyimpan tangkapan layar, trace, dan video ke `tmp/e2e/<nama-tes>/`
(login setup matriks peran ke `tmp/e2e/status-masuk-<akun>/`);
buka trace dengan `python -m playwright show-trace <berkas.zip>`.

## Regresi visual

Jalankan seluruh tangkapan portal terhadap gambar acuan lokal:

```sh
scripts/browser-slot.sh python -m pytest tests/e2e/test_e2e_visual.py
```

Saat tampilan baru sudah disetujui, perbarui gambar acuan secara eksplisit:

```sh
SEBATIK_E2E_UPDATE_VISUAL=1 scripts/browser-slot.sh python -m pytest tests/e2e/test_e2e_visual.py
```

Gambar acuan berada di `tmp/e2e/visual/acuan/` dan selisih yang melampaui
toleransi 0,75% piksel di `tmp/e2e/visual/selisih/`; keduanya diabaikan Git.
Tes memakai dunia data segar, ukuran desktop dan ponsel, reduced motion,
serta waktu tetap agar tahun pada kaki halaman tidak mengubah gambar secara
tak sengaja.
