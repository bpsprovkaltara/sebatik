# Desain Mekanisme Uji Skenario Admin & Operator

## Tujuan

Menyediakan mekanisme uji yang mencakup seluruh skenario operasional peran
**Admin** dan **Operator** — termasuk kasus batasnya — dan memperbaiki cacat
yang terbukti oleh uji tersebut. Verifikator hanya hadir sebagai aktor
pendukung (memutus usulan), bukan sasaran cakupan.

Mekanismenya dua lapis:

1. **Suite skenario API** (`tests/skenario/`) — pytest + TestClient di atas
   basis data Alembic sungguhan, jalan di CI.
2. **E2E browser** (`tests/e2e/`) — Playwright Python yang menempel ke Chrome
   yang sudah terbuka lewat CDP, dijalankan **manual di Mac saja**, tidak di CI.

Kasus batas dicatat dalam satu katalog resmi yang ditegakkan tes: setiap ID
kasus wajib punya tes ber-penanda, dan setiap penanda wajib ada di katalog.

## Keputusan

| Pertanyaan | Keputusan | Alasan |
|---|---|---|
| Bentuk mekanisme | Suite API + E2E browser | E2E sudah direncanakan `docs/refactoring/testing-ci.md §2` tetapi belum dibangun |
| Tempat E2E jalan | Lokal, manual | Mac 8 GB: tidak boleh ada engine browser kedua; CI tidak diberi beban E2E |
| Cacat yang terbukti | Diperbaiki dalam pekerjaan ini | — |
| Operator provinsi (`65`) | Tetap sah; usulan massal hanya untuk kabupaten/kota | `cli seed` sengaja membuat `operator.65.1/2` dan pemasangan berjalan memakainya. Massal provinsi menulis angka tanpa `usulan_id` yang lalu terbuka ditimpa unggahan admin; `workbook.yaml` menyebut Pemenuhan Data untuk kab/kota |
| Unggahan admin menggantung / basi | Endpoint tolak + gugurkan unggahan lama | Tombol "Batal" di UI hanya mengosongkan tampilan; baris DB tetap menunggu |
| Hapus indikator beserta antrean | Tolak 409 selama ada usulan menunggu | Usulan menunggu hilang tanpa keputusan |
| Validasi angka | Nilai hingga, tahun 1900–2100, periode diperiksa ulang saat disetujui | `float` form menerima `nan`/`inf`/`1e309`; periode basi lolos |
| Pendekatan | Aktor + DB segar per tes; E2E Python | Isolasi untuk alur panjang; satu bahasa, benih dan Aktor dipakai bersama |
| KB-06 (username peka huruf), KB-31 (MIME tidak dicocokkan isi) | Dikunci sebagai perilaku, tidak diperbaiki | `nosniff` terpasang; risiko rendah |

## Ruang lingkup

- Suite `tests/skenario/`, katalog kasus batas, dan tes penegaknya.
- Harness dan enam skenario `tests/e2e/`, beserta runbook.
- Perbaikan P-1 s.d. P-7 (di bawah), termasuk migrasi `0006`, satu endpoint
  baru, dan penyesuaian frontend.
- Pemberian penanda `kasus` pada tes lama yang sudah mencakup kasus katalog.

## Di luar ruang lingkup

- E2E di CI, dan mengunduh/menjalankan Chromium milik Playwright.
- Skenario yang sasarannya verifikator atau pengunjung publik.
- Normalisasi huruf username (KB-06) dan pemeriksaan tanda tangan berkas bukti
  (KB-31).
- Perubahan pada `cli seed` maupun pada akun operator provinsi yang sudah ada.
- Perubahan yang belum di-commit di working tree saat ini (`.github/workflows/ci.yml`,
  `backend/app/config.py`, `.python-version`, spec `run-dev-mac`) — tidak disentuh
  dan tidak ikut commit.

## Arsitektur mekanisme uji

```
tests/
  skenario/
    dunia.py                  # templat DB (Alembic + benih) dibangun sekali per sesi;
                              # pembuat app + TestClient di atas salinan berkasnya
    conftest.py               # fixture `dunia`: salinan DB segar per tes, settings
                              # archive_dir/evidence_dir diarahkan ke tmp tes itu,
                              # pembatas login dikosongkan sebelum/sesudah
    benih.py                  # benih skenario sendiri (benih tes kontrak tidak disentuh)
    aktor.py                  # Aktor(klien, username, sandi)
    berkas.py                 # pembuat .xlsx uji (master & pemenuhan) + lampiran mini
    test_admin_akun.py
    test_admin_indikator.py
    test_admin_unggahan.py
    test_operator_usulan.py
    test_operator_massal.py
    test_alur_lintas_peran.py
  e2e/
    conftest.py
    test_e2e_admin.py
    test_e2e_operator.py
  unit/test_katalog_kasus.py
docs/pengujian/katalog-kasus-batas.md
docs/pengujian/e2e-lokal.md
requirements-e2e.txt
```

### Dunia uji

- Templat SQLite dibangun satu kali per sesi pytest dengan `alembic upgrade head`
  lalu diisi `benih.py`. Setiap tes menyalin berkas templat itu (`shutil.copy`),
  sehingga tidak ada keadaan bersama dan urutan tes bebas.
- App dibuat dengan `create_app()` dan `dependency_overrides[get_session]` ke
  salinan tersebut, dengan `PRAGMA foreign_keys=ON` seperti fixture yang ada.
- `settings.archive_dir` dan `settings.evidence_dir` di-monkeypatch ke `tmp_path`
  tes itu, supaya tidak ada berkas yang tertulis ke `data/`.
- `pembatas_login.kosongkan()` dipanggil sebelum dan sesudah setiap tes.

### Benih skenario

Minimal yang dibutuhkan katalog:

- Wilayah: provinsi `65` dan dua kabupaten/kota aktif (mis. `6501`, `6502`).
- Indikator tahunan dan indikator `SEMESTERAN` berbulan rilis, keduanya
  terverifikasi; satu indikator belum terverifikasi.
- Akun: satu admin, satu verifikator `65`, dua operator kabupaten/kota di
  wilayah berbeda, dan satu operator provinsi `65`;
  semuanya tanpa bendera wajib-ganti kecuali yang dibuat dalam tes.
- Nilai provinsi dan wilayah secukupnya agar beranda wilayah dan ekspor
  punya angka pembanding.

### Aktor

Pembungkus tipis TestClient. Aktor hanya memanggil HTTP; tidak pernah menulis
basis data. Asersi hasil boleh membaca basis data lewat session tes.

Metode: `masuk()`, `ganti_sandi()`, `buat_akun()`, `ubah_status()`,
`reset_sandi()`, `buat_indikator()`, `perbarui_indikator()`, `hapus_indikator()`,
`koreksi_arah_baik()`, `kirim_usulan()`, `unggah_massal()`, `putuskan()`,
`putuskan_massal()`, `unggah_admin()`, `setujui_unggahan()`, `tolak_unggahan()`.
Setiap metode mengembalikan `Response` apa adanya; tes yang menegaskan kodenya.

### Berkas uji

Pembuat workbook yang kini menjadi fungsi privat `_workbook` di
`tests/api/test_unggahan.py` (master, 86 indikator) dan
`tests/api/test_usulan_massal.py` (pemenuhan per wilayah) dipindah ke
`tests/skenario/berkas.py`; kedua berkas tes lama mengimpornya dari sana.

### Penanda dan penegak katalog

- `pyproject.toml` mendaftarkan penanda `kasus(id)` dan `e2e`.
- Setiap tes kasus batas diberi `@pytest.mark.kasus("KB-nn")` (boleh lebih dari satu).
- `tests/unit/test_katalog_kasus.py` membaca ID `KB-nn` dari
  `docs/pengujian/katalog-kasus-batas.md` dan dari sumber tes (regex atas
  `kasus("KB-nn")`), lalu menegaskan kedua himpunan sama. Tes E2E ikut dihitung.

## Katalog kasus batas

Tanda: **A** sudah ada tesnya (tinggal diberi penanda) · **B** tes baru ·
**P** perbaikan + tes baru.

### Akun & sesi (Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-01 | Buat operator di wilayah kabupaten/kota | 200; akun baru `harus_ganti_password` | B |
| KB-03 | Buat verifikator di luar `65` | 422 | B |
| KB-04 | Buat akun ber-peran `PENGUNJUNG` atau peran asing | 422 | P |
| KB-05 | Wilayah tidak ada / nonaktif | 422 | B |
| KB-06 | Username ganda | 409; beda huruf besar-kecil = akun berbeda (dikunci) | B |
| KB-07 | Sandi awal < 12 karakter | 422 | B |
| KB-08 | Akun dinonaktifkan saat masih login | Token akses 401, penyegaran 401, login 401; diaktifkan lagi → bisa login | B |
| KB-09 | Admin menonaktifkan dirinya / admin lain | 422 / boleh | B |
| KB-10 | Reset sandi oleh admin | Sandi lama gagal; bendera wajib-ganti; semua rute 403 kecuali `ganti-password` | A+B |
| KB-11 | Ganti sandi ke sandi yang sama | 422 | P |
| KB-12 | Ganti sandi dengan sandi lama salah | 401 | B |
| KB-13 | Ubah status / reset sandi akun yang tidak ada | 404 | B |

### Indikator (Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-14 | ID tak konsisten / ID ganda / klasifikasi di luar master | 422 / 409 / ditolak | A |
| KB-15 | Periodisitas atau bulan rilis tidak sah | 422 | A |
| KB-16 | Hapus tanpa konfirmasi | Ditolak | A |
| KB-17 | Hapus saat ada usulan tunggal `MENUNGGU_VERIFIKASI` | 409, pesan menyebut jumlahnya | P |
| KB-18 | Hapus saat ada usulan massal menunggu yang memuat indikator itu | 409 | P |
| KB-19 | Hapus setelah antrean diputus | Nilai & usulan terhapus; `log_perubahan` tetap (id dikosongkan) | A |
| KB-20 | Koreksi arah baik | `NAIK`/`TURUN` → terverifikasi & tercatat di log; huruf kecil/asing 422; id tak ada 404 | B |
| KB-21 | Periodisitas diubah saat usulan berperiode masih menunggu | Setujui 409; tolak tetap bisa | P |

### Unggahan Excel (Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-22 | Bukan `.xlsx` / `.xls` lama / teks berganti nama | 422 | A |
| KB-23 | Berkas > 30 MB | 413 | B |
| KB-24 | Disetujui dua kali | 404 | A |
| KB-25 | Tolak unggahan | Alasan wajib; status `DITOLAK`; angka tak berubah; setujui sesudahnya 404 | P |
| KB-26 | Dua pratinjau menunggu, yang lebih baru disetujui | Yang lama `DITOLAK` "Digantikan unggahan #N" dan tak bisa disetujui | P |
| KB-27 | Nilai hasil verifikasi saat unggahan | Tidak ditimpa | A |

### Usulan tunggal (Operator, Admin)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-28 | Operator kirim realisasi & target; `wilayah_kode` lain di form | `MENUNGGU_VERIFIKASI`; wilayah terkunci ke wilayahnya | B |
| KB-29 | Bukti: tidak ada / format salah / > 10 MB / beberapa sekaligus | 422 / 422 / 413 / diterima | A+B |
| KB-30 | Nama berkas bukti berisi `../` | Tidak menembus direktori bukti | A |
| KB-31 | MIME klien tidak cocok dengan isi | Diterima, disajikan dengan `nosniff` (dikunci) | B |
| KB-32 | Aturan periode (target berperiode, realisasi berkala tanpa periode, di luar rentang, tahunan berperiode) | 422 | A |
| KB-33 | `nilai` = `nan` / `inf` / `1e309` | 422 | P |
| KB-34 | `tahun` < 1900 atau > 2100 | 422 | P |
| KB-35 | Indikator tidak ada / belum terverifikasi | 404 / diterima (dikunci) | B |
| KB-36 | Dua usulan menunggu untuk kunci yang sama | Keputusan terakhir menang; log mencatat keduanya | B |
| KB-37 | Operator membuka usulan/bukti operator lain; operator mencoba memutus | 403 | A+B |
| KB-38 | Admin mengusulkan tanpa `wilayah_kode`; admin mencoba memutus | 422 / 403 | A+B |
| KB-39 | Setuju = tepat satu baris; tolak tak mengubah angka publik; tak bisa diputus ulang | Sesuai | A |

### Usulan massal (Operator)

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-40 | Template | Hanya operator; berisi sheet wilayahnya | A |
| KB-02 | Operator provinsi (`65`) meminta template / mengunggah usulan massal | 422; usulan tunggalnya tetap diterima | P |
| KB-41 | Tanpa bukti / bukan `.xlsx` / > 30 MB | 422 / 422 / 413 | A+B |
| KB-42 | Sheet wilayah lain / berkas kosong / indikator asing | 422 | A |
| KB-43 | Sel teks `nan`/`inf` / sel galat `#DIV/0!` | 422 / 422 | P+B |
| KB-44 | Tolak tanpa alasan / keputusan kedua | 422 / 404; angka tak berubah | A |
| KB-45 | Batch kedua mengoreksi batch pertama | Sesuai | A |
| KB-46 | Batch menimpa nilai wilayah dari usulan tunggal | Nilai batch berlaku; diff menampilkan asal `usulan#N` (dikunci) | B |
| KB-47 | Operator membuka batch operator lain | 403 | A |

### Alur lintas peran

| ID | Kasus | Harapan | |
|---|---|---|---|
| KB-48 | Admin buat operator → operator ganti sandi → kirim usulan → verifikator setuju | `nilai_tahun` detail capaian wilayah (`GET /capaian-explorer/{id}?wilayah_kode=…&tahun=…`) memuat angkanya. Ekspor CSV hanya memuat angka provinsi, jadi tidak dipakai | B |
| KB-49 | Usulan ditolak | Operator melihat `DITOLAK` + alasan; angka publik tetap | B |

## Perbaikan

### P-1 · Peran akun dan wilayah usulan massal (KB-04, KB-02)

- `services/pengguna.periksa_pembuatan`: peran wajib anggota `PERAN_INTERNAL`
  (`security.py`) → `PENGUNJUNG` ditolak 422.
- `services/usulan_massal.periksa_wilayah_massal(wilayah_kode)`: `KODE_PROVINSI`
  → `Penolakan(422, "Usulan massal hanya untuk kabupaten/kota; angka provinsi
  dikirim lewat usulan tunggal")`. Dipanggil `routers/usulan_massal` pada
  `unduh_template` dan `unggah_massal` (melalui `_wilayah_operator`).
- Operator provinsi tetap boleh usulan tunggal: nilainya ber-`usulan_id`,
  sehingga dilindungi pagar unggahan admin.
- `frontend/src/pages/AdminPage.jsx`: panel usulan massal disembunyikan bagi
  operator ber-wilayah `65`.
- `cli seed` dan akun yang sudah ada tidak berubah.

### P-2 · Ganti sandi (KB-11)

- `services/auth.ganti_password`: setelah sandi lama terverifikasi (salah → 401),
  sandi baru yang sama dengan hash saat ini ditolak 422 "Kata sandi baru harus
  berbeda dari yang lama".

### P-3 · Hapus indikator yang masih punya antrean (KB-17, KB-18)

- `repositories/tata_kelola`: `hitung_usulan_menunggu(session, id_indikator)` dan
  `diff_massal_menunggu(session)` (mengembalikan `ringkasan_diff` usulan massal
  berstatus menunggu).
- `services/indikator.periksa_antrean_penghapusan(session, id_indikator)`:
  mengumpulkan ID dari `nilai_baru`, `nilai_berubah`, `ketersediaan_baru` tiap
  diff; bila ada antrean → `Penolakan(409, "Masih ada N usulan menunggu
  verifikasi untuk indikator ini; putuskan dulu sebelum menghapus")`.
- `routers/admin.hapus_indikator_admin` memanggilnya sesudah pemeriksaan
  konfirmasi dan 404. Perulangan tetap di service (aturan `test_arsitektur.py`).

### P-4 · Periode basi saat verifikasi (KB-21)

- `services/verifikasi.periksa_periode_saat_disetujui(indikator, usulan)`: memakai
  `services/periode.periksa_periode_indikator`; bila tak lagi sah →
  `Penolakan(409, "Periodisitas indikator berubah sejak usulan dikirim — tolak
  usulan ini dan minta operator mengirim ulang")`.
- Dipanggil `routers/usulan.verifikasi_usulan` hanya bila keputusan `DISETUJUI`.

### P-5 · Validasi angka (KB-33, KB-34, KB-43)

- `services/verifikasi.periksa_angka(nilai, tahun)`: `math.isfinite(nilai)` wajib
  (422 "Nilai harus berupa angka hingga"); `TAHUN_MINIMUM = 1900`,
  `TAHUN_MAKSIMUM = 2100` (422). Dipanggil `routers/usulan.kirim_usulan`.
  Batas tahun ini pagar kewajaran masukan, bukan tata letak ETL, sehingga tidak
  melanggar aturan "rentang tahun hanya di `workbook.yaml`".
- `src/etl/transform/pemenuhan._angka`: hasil tak hingga ditolak keras dengan
  jalur galat yang sama seperti teks tak terbaca → 422 `BerkasTidakValid` di API.
- Jalur unggahan admin (`src/etl/common.parse_angka`) sudah membuang `nan`/`inf`
  menjadi `None`; tidak diubah.
- Form UI (`tahun` min 2000, max 2045) lebih ketat dari API; dibiarkan.

### P-6 · Tolak dan gugurkan unggahan admin (KB-25, KB-26)

- Migrasi `backend/alembic/versions/0006_penolakan_unggahan.py`: tambah
  `unggahan_excel.alasan_penolakan TEXT NULL` dan
  `unggahan_excel.ditolak_pada TIMESTAMP WITH TIME ZONE NULL`; downgrade
  menghapus keduanya. Model `UnggahanExcel` ikut.
- Repository: `tolak_unggahan(unggahan, alasan, waktu)` dan
  `gugurkan_unggahan_lebih_lama(session, id_acuan, waktu)` (status menunggu dan
  `id < id_acuan` → `DITOLAK`, alasan "Digantikan unggahan #<id_acuan>").
- Service `unggahan.tolak(session, unggahan, alasan, pengguna_id)`: alasan kosong
  → `Penolakan(422)`; mencatat aktivitas `unggahan_ditolak`.
  `unggahan.terapkan` memanggil `gugurkan_unggahan_lebih_lama` dalam transaksi
  persetujuan yang sama.
- Router: `POST /api/v1/admin/unggah/{unggahan_id}/tolak` (Admin, form `alasan`)
  → `StatusResponse {"status": "DITOLAK"}`; bukan unggahan menunggu → 404.
- Skema `RiwayatUnggahan`: field opsional `alasan_penolakan` dan `ditolak_pada`.
- Frontend: `api/endpoints.tolakUnggahan(id, alasan)`; tombol "Batal" di
  `UnggahExcelPanel.jsx` memanggilnya dengan alasan "Dibatalkan admin saat
  pratinjau" lalu memuat ulang riwayat; kolom penerapan menampilkan
  "ditolak — {alasan}" untuk status `DITOLAK`. Tes Vitest panel diperbarui.

### P-7 · Dokumen

- `AGENTS.md` (§Alur data) dan `docs/refactoring/testing-ci.md §3.1`: operator
  mengirim realisasi **dan** target, sesuai spec 2026-09-02.
- `AGENTS.md` §Pengujian: `tests/skenario/`, penanda `kasus`, katalog,
  `tests/e2e/` + runbook; jumlah tes dan cakupan diperbarui.

### Perubahan kontrak (di-commit bersama tesnya)

- Endpoint baru `POST /admin/unggah/{id}/tolak`.
- Dua field opsional baru di `RiwayatUnggahan`.
- 409 baru: hapus indikator (antrean), verifikasi usulan (periode basi).
- 422 baru: buat akun (`PENGUNJUNG`), template & unggah massal (wilayah
  provinsi), ganti sandi (sama), kirim usulan (nilai tak hingga, tahun), unggah
  massal (sel tak hingga).
- Tidak ada perubahan pada respons publik. Endpoint baru ber-`response_model`,
  jadi `TANPA_SKEMA_JSON` di `test_kontrak_openapi.py` tidak berubah.

## E2E lokal

### Harness (`tests/e2e/conftest.py`)

- Seluruh folder dilewati bila `SEBATIK_E2E_CDP` kosong atau `playwright` tak
  terpasang (`pytest.importorskip`). CI tidak pernah mengisinya.
- `SEBATIK_E2E_CDP` berisi URL CDP (`http://…`/`ws://…`) atau `auto`: baca port
  dan path ws dari `~/Library/Application Support/Google/Chrome/DevToolsActivePort`.
- Bila `frontend/dist` tidak ada, tes gagal cepat (`pytest.fail`) dengan pesan
  yang menyuruh menjalankan `cd frontend && pnpm build`, sebab `create_app()`
  hanya memasang build yang sudah ada.
- Server per tes: DB segar dari `tests/skenario/dunia.py`, `uvicorn.Server` di
  thread pada `127.0.0.1` port acak, menunggu `/api/v1/health`, dihentikan
  sesudahnya. Data disiapkan dengan Aktor lewat API.
- Browser: `chromium.connect_over_cdp` sekali per sesi. Setiap tes memakai
  `browser.new_context()` sendiri (cookie terpisah dari profil pengguna, tab
  pengguna tak disentuh) dan `context.close()` sesudahnya.
  `browser.close()` **tidak pernah** dipanggil.
- Gagal → screenshot dan trace ke `tmp/e2e/<nama-tes>/`. Berjalan berurutan.

### Selektor

Pakai `data-uji` yang sudah ada (panel unggah, usulan massal, form indikator)
dan selektor aksesibel (placeholder, `name`, teks tombol). Tambahan `data-uji`
tanpa perubahan perilaku: form akun, baris tabel akun, form ganti sandi, form
usulan, tabel usulan beserta tombol setujui/tolak per baris, status baris
riwayat unggahan.

### Skenario

| ID | Alur | Kasus |
|---|---|---|
| E2E-01 | Admin membuat operator kab/kota lewat form; akun muncul di tabel | KB-01 |
| E2E-02 | Operator login pertama → layar wajib ganti sandi → sandi sama ditolak → ganti → ruang kerja | KB-10, KB-11 |
| E2E-03 | Operator kirim realisasi + bukti PDF → "menunggu" → verifikator setuju → riwayat operator "DISETUJUI" dan detail capaian wilayah (diambil dari dalam halaman) memuat angkanya | KB-48 |
| E2E-04 | Operator unggah pemenuhan + bukti → pratinjau → kirim → verifikator tolak beralasan → operator lihat `DITOLAK` + alasan | KB-49 |
| E2E-05 | Admin unggah Excel master → pratinjau → Batal → riwayat "ditolak — Dibatalkan admin saat pratinjau" | KB-25 |
| E2E-06 | Admin hapus indikator yang punya usulan menunggu → pesan 409 tampil, indikator tetap | KB-17 |

### Runbook (`docs/pengujian/e2e-lokal.md`)

1. `pip install -r requirements-e2e.txt` — **tanpa** `playwright install`.
2. `cd frontend && pnpm build`.
3. Chrome: buka `chrome://inspect/#remote-debugging`, nyalakan sakelarnya;
   setujui dialog izin saat tes menempel.
4. `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e`.
5. Matikan sakelar sesudahnya — selama menyala, proses lokal mana pun dapat
   mengendalikan Chrome sepenuhnya.

### Risiko

Kemampuan `connect_over_cdp` menempel ke Chrome 152 lewat sakelar
`chrome://inspect` belum terbukti (`--remote-debugging-port` tidak berlaku untuk
profil bawaan sejak Chrome 136). Langkah 1 adalah spike pembuktiannya. Bila
gagal, pekerjaan berhenti dan keputusan dikembalikan ke pemilik — tidak ada
fallback ke Chromium milik Playwright.

## Urutan kerja

Setiap perbaikan: tes kasus batas merah dulu → perbaikan → hijau.

0. **Baseline**: `pytest`, `ruff`, `mypy`, `pnpm lint`, `pnpm test` pada kondisi
   sekarang; catat hasilnya.
1. **Spike CDP** (sekali pakai, tidak disimpan).
2. **Fondasi**: penanda di `pyproject.toml`; `tests/skenario/{dunia,benih,aktor,berkas}.py`;
   pemindahan pembuat workbook; katalog + `test_katalog_kasus.py`; penanda pada
   tes lama berstatus A.
3. **Tes skenario B** per area. Harus hijau tanpa perubahan kode produksi; tes
   yang merah berarti cacat di luar katalog → berhenti dan laporkan.
4. **Perbaikan P-1 s.d. P-6**, termasuk migrasi `0006` dan uji naik-turunnya.
5. **Frontend**: panel massal disembunyikan bagi operator provinsi, Batal →
   tolak, riwayat ditolak, pesan 409,
   `data-uji`; Vitest.
6. **E2E**: harness, enam skenario, runbook; dijalankan di Mac.
7. **Dokumen** P-7.

Commit per langkah hanya dengan izin eksplisit pemilik repo (repo berada di
tier `03-reference/`); tidak ada push.

## Kriteria selesai

- `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` hijau; tidak
  ada skip baru selain folder `e2e`.
- `ruff check .`, `ruff format --check .`, `mypy backend src` bersih.
- `python -m alembic -c backend/alembic.ini upgrade head`, `downgrade -1`,
  `upgrade head` sukses di SQLite lokal (PostgreSQL diuji CI).
- `cd frontend; pnpm lint; pnpm test; pnpm build` hijau.
- `test_katalog_kasus` membuktikan 49 ID `KB` dan penanda `kasus` cocok dua arah.
- `test_arsitektur.py` dan `test_kontrak_openapi.py` tetap hijau.
- `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e` lulus 6/6 di Mac, dengan
  keluaran terlampir.
