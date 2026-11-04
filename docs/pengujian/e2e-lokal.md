# Uji E2E Lokal

E2E memakai Chromium headless dengan profil terisolasi. Setiap tes mendapat
server uji di port bebas dan basis data segarnya sendiri, serta context browser
terpisah. Smoke matriks peran (`test_e2e_peran.py`) memakai satu server per
modul dan `storageState` hasil login sekali per akun uji.

Job CI `e2e` menjalankan seluruh folder ini pada setiap PR dan mengunggah
artefak `e2e-trace` (isi `tmp/e2e/`) bila gagal. Tidak ada rerun: plugin
`rerunfailures` dimatikan di `pyproject.toml`, jadi tes flaky tetap merah.

1. `pip install -r requirements-e2e.txt` dan
   `PLAYWRIGHT_SKIP_BROWSER_GC=1 python -m playwright install chromium` bila
   Chromium Playwright belum tersedia. Variabel tersebut menjaga cache build
   browser yang mungkin dipakai proyek lain.
2. `cd frontend && bun run build && cd ..` — server uji menyajikan `frontend/dist`.
3. Jalankan `python -m pytest tests/e2e -v`. Folder ini hanya dikoleksi bila
   ditunjuk eksplisit; `python -m pytest` biasa dan job CI `backend` melewatinya.

Mode CDP ke Chrome pengguna tetap tersedia hanya bila diminta eksplisit:
aktifkan remote debugging di `chrome://inspect/#remote-debugging`, lalu jalankan
`SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`. Terima dialog **Allow
remote debugging?** saat koneksi dimulai. Mode `auto` membaca port dan path
WebSocket dari `DevToolsActivePort` pada profil Chrome aktif. Matikan remote
debugging setelahnya.

Tes yang gagal menyimpan tangkapan layar, trace, dan video ke `tmp/e2e/<nama-tes>/`
(login setup matriks peran ke `tmp/e2e/status-masuk-<akun>/`);
buka trace dengan `python -m playwright show-trace <berkas.zip>`.

## Aksesibilitas dan tata letak

- `periksa_axe` (`langkah.py`) memindai halaman dengan axe-core (tag WCAG 2.0–2.2
  A/AA). Pelanggaran `serious`/`critical` menggagalkan tes. Smoke matriks peran
  memindai ruang kerja tiap akun dan beranda publik. Pelanggaran yang sudah
  diketahui dimatikan per aturan saja, dengan komentar tautan issue-nya.
- `test_e2e_tata_letak.py` memeriksa luapan horizontal dan kontras teks pita
  judul (latar gradien, yang dilewati axe) serta kaki halaman di semua rute dan
  ruang kerja, ukuran desktop dan ponsel.
- Perbandingan screenshot dihapus: acuannya hanya ada di `tmp/` lokal dan
  bergantung font mesin, sehingga tidak pernah bisa berjalan di CI.
