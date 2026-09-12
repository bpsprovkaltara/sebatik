# Spec: Periodisitas Indikator, Rilis Terbaru, dan Satuan yang Jelas

Tanggal: 2026-09-11
Status: Disetujui (sesi brainstorming), menunggu tinjauan spec
Pemicu: kartu makro beranda "Penciptaan Lapangan Kerja yang Baik: Tingkat
Pengangguran Terbuka (Semester 1;Semester 2)" menampilkan nilai `3.9;3.85`.

## 1. Latar masalah

Pemeriksaan basis data lokal (PostgreSQL, 86 indikator, 660 baris nilai) dan
kode menemukan lima hal:

1. **Periodisitas hanya teks bebas.** `indikator.frekuensi` dan
   `indikator.periode_data` disalin dari workbook ("Dua kali per tahun (Februari
   dan Agustus)", "Dana Pihak Ketiga = Bulanan PDRB = Triwulan"). Tidak ada kode
   yang membacanya, dan keduanya kadang bertentangan (IUP-037: frekuensi
   "Tahunan", periode_data "Bulanan").
2. **Skema rilis periodik ada tetapi tidak terpakai.** `nilai_indikator.periode`
   (1–4) dan `label_periode` tersedia, `repositories/nilai.seri_teramati()` sudah
   memilih rilis terbaru per tahun — tetapi 0 dari 660 baris memakai `periode`.
   Nomor 1–4 tidak menyatakan semester atau triwulan, bulanan (inflasi) tidak
   muat karena CHECK 1–4, dan nama bulan ditebak dari nama indikator
   (`services/nilai.label_periode_tampil`: "kemiskinan" → Maret/September,
   "pengangguran" → Februari/Agustus).
3. **TPT tersimpan sebagai teks.** Sel workbook `3.9;3.85` masuk utuh sebagai
   `nilai_teks` baris tahunan (nilai NULL, `satuan_catatan` "Nilai tidak tunggal
   / bukan angka"). Backend sudah memakai 3,85 untuk menghitung perubahan
   (`angka_terakhir`), tetapi kartu menampilkan teks mentahnya dan label periode
   tidak muncul. Hanya IUP-028 tahun 2021–2025 yang terdampak.
4. **Nilai tahunan indikator semesteran tanpa keterangan rilis.** Kemiskinan
   2025 = 5,54 — tidak tercatat Maret atau September.
5. **Satuan kosong untuk 86/86 indikator.** Peta satuan lengkap ada di
   `src/etl/units.py` tetapi hanya dipakai jalur ETL lama (`extract/master.py`).
   Jalur master yang berlaku menulis `satuan: None` (`src/etl/database.py:128`)
   dan seed JSON tidak punya kunci `satuan`. Satuan yang terlihat sekarang hanya
   kebetulan terbawa di ekor nama ("(%)", "(Rp Juta)"), dan
   `frontend/src/lib/format.js` `displayedUnit()` sengaja menyembunyikan satuan
   indeks.

## 2. Keputusan desain (terkunci selama sesi)

| # | Keputusan |
|---|---|
| 1 | Cakupan **A + B lengkap**: satuan diisi dan ditampilkan di semua halaman; periodisitas eksplisit mendukung semesteran, triwulanan, bulanan. |
| 2 | `periode` = **urutan periode di dalam periodisitasnya** (semester 1–2, triwulan 1–4, bulan 1–12). `NULL` = tahunan. |
| 3 | Nama bulan rilis per indikator **opsional**. Label memakai **satu bentuk saja**: nama bulan bila ditentukan ("Maret 2025"), urutan generik bila tidak ("Semester 1 2025"). Tidak pernah digabung ("Semester 1 (Maret)" dilarang). |
| 4 | Kartu menampilkan **rilis terbaru di tahun terpilih**. |
| 5 | Perubahan dibandingkan dengan **periode yang sama tahun lalu** (Agustus 2025 vs Agustus 2024; tahunan vs tahunan). Bila pasangan tidak ada, perubahan tidak ditampilkan — tidak ada perbandingan campuran. |
| 6 | Nilai tahunan lama indikator non-tahunan **dibiarkan tahunan** dan diberi label "Tahun 2025 (rilis tidak tercatat)". Nilai periodik yang disetujui kemudian otomatis menggantikannya. |
| 7 | Tampilan satuan: **angka + satuan ringkas + baris keterangan satuan lengkap**; indeks ikut ditampilkan (lihat §7.1). |
| 8 | Sembilan indikator turunan PDRB (ISV-003, ISV-006, IUP-017, IUP-036, IUP-037, IUP-049, IUP-052, IUP-053, IUP-055) **TAHUNAN**; bisa diubah per indikator lewat admin. |
| 9 | Skema lewat Alembic; isi data lewat CLI idempoten (bukan migrasi), sesuai aturan repo. |

## 3. Model data

### 3.1 Enum baru — `backend/app/models/enums.py`

`Periodisitas`: `TAHUNAN | SEMESTERAN | TRIWULANAN | BULANAN`, dengan jumlah
periode per tahun `{TAHUNAN: 0, SEMESTERAN: 2, TRIWULANAN: 4, BULANAN: 12}`.

### 3.2 Kolom baru di `indikator`

| Kolom | Tipe | Catatan |
|---|---|---|
| `periodisitas` | String(12) NULL | CHECK NULL atau ∈ enum `Periodisitas`. NULL = belum ditetapkan, diperlakukan sebagai TAHUNAN. Sengaja nullable: dengan default `'TAHUNAN'` CLI "isi bila kosong" tidak bisa membedakan nilai bawaan dari pilihan admin. |
| `bulan_rilis` | JSON NULL | Daftar bulan (1–12), opsional. Bila terisi, panjangnya harus sama dengan jumlah periode (SEMESTERAN 2, TRIWULANAN 4), atau 1 untuk TAHUNAN. BULANAN harus kosong. |

Validasi panjang `bulan_rilis` dijaga di service (satu fungsi, dipakai admin
CRUD dan CLI), bukan CHECK basis data — JSON tidak portabel untuk CHECK antara
SQLite dan PostgreSQL.

### 3.3 Perubahan kolom

- `nilai_indikator.periode` dan `usulan_nilai.periode`: CHECK
  `BETWEEN 1 AND 4` → `BETWEEN 1 AND 12`. Makna 1/2 = semester tetap sama.
- `nilai_indikator.label_periode`: **dihapus**. Label dihitung saat dibaca
  (§5.1). Aman karena belum ada baris yang memakai `periode`.

### 3.4 Migrasi `0005_periodisitas_indikator`

Skema saja: tambah dua kolom, perluas dua CHECK, hapus `label_periode`.
`downgrade()` membalik semuanya (kolom `label_periode` dibuat ulang kosong;
CHECK dikembalikan ke 1–4 — downgrade gagal dengan pesan jelas bila ada baris
`periode > 4`).

## 4. Isi data: satuan dan periodisitas

### 4.1 Satu tempat: `src/etl/config/atribut_indikator.yaml`

Berkunci ID indikator, memuat `satuan`, `periodisitas`, `bulan_rilis`.
Menggantikan daftar posisional `ISV_UNITS`/`IUP_UNITS`/`IUP_IDS` di
`src/etl/units.py` yang rawan bergeser. `indicator_unit()` tetap ada sebagai
API, membaca YAML ini (dipakai `extract/master.py`).

### 4.2 Pemakai

| Jalur | Perilaku |
|---|---|
| `scripts/ekspor_seed_indikator.py` → `backend/app/data/indikator_seed.json` | Seed memuat tiga kolom; `cli seed` langsung terisi pada pemasangan baru. |
| CLI baru `perbarui-periode-satuan` | Pemasangan lama: mengisi kolom yang masih kosong dari seed, lalu memecah nilai teks (§4.4). Idempoten. |
| `src/etl/database.py` (unggah workbook master) | Berhenti menulis `satuan: None`. Kunci ikut hanya untuk indikator yang kolomnya masih kosong — pola `kelompok_makro` — agar unggah ulang tidak menimpa editan admin. |
| Admin CRUD (`services/indikator.py`, `IndikatorManager`) | `satuan` sudah bisa diedit; ditambah `periodisitas` dan `bulan_rilis` dengan validasi §3.2. |

### 4.3 Isi awal

**Satuan** — 84 diambil langsung dari `units.py` (ekor nama "(Ribu Orang)",
"(% PDRB)", "(kWh)", "(SBM/Rp Milyar)", "(m3/detik)" cocok; nilai realisasi
yang ada masuk skala satuannya); 2 kosong di sumber diturunkan dari nama.
Empat indikator ditetapkan dengan catatan tinjauan:

| ID | Satuan | Catatan |
|---|---|---|
| IUP-004 | Persen (%) | Nama memuat "(per 100.000 penduduk)" tetapi sub-indikatornya "cakupan penemuan kasus" |
| IUP-008, IUP-009 | Persen (%) | Kosong di sumber (baris duplikat); diturunkan dari nama "Persentase…" |
| IUP-035 | Persen (%) | Koefisien variasi harga |

**Periodisitas**

| Periodisitas | Indikator | `bulan_rilis` |
|---|---|---|
| SEMESTERAN | ISV-004, IUP-014 (kemiskinan), ISV-005 (gini) | `[3, 9]` |
| SEMESTERAN | IUP-028 (TPT), IUP-030 (TPAK perempuan) | `[2, 8]` |
| BULANAN | IUP-050 (inflasi y-on-y) | — |
| TAHUNAN | IUP-013, IUP-025 (sumber memakai publikasi Agustus) | `[8]` |
| TAHUNAN | Sisanya, termasuk 3/5/10-tahunan dan sembilan turunan PDRB | — |

`bulan_rilis` lima indikator semesteran diisi demi kontinuitas label yang kini
tampil; admin bisa mengosongkannya dan label berubah ke "Semester 1/2".

### 4.4 Pemecahan nilai teks multi-rilis

Untuk indikator non-tahunan, baris **tahunan** dengan `nilai_teks` berbentuk
`a;b[;…]` dipecah menjadi baris `periode = 1…N` bila jumlah angka = jumlah
periode, lalu baris teks aslinya dihapus. Jumlah tidak cocok → dibiarkan dan
dilaporkan di keluaran CLI. Baris dengan `usulan_id` terisi tidak pernah
disentuh. Aturan pemecahan satu fungsi murni dipakai CLI dan
`src/etl/database.py`, sehingga unggah workbook berikutnya langsung
menghasilkan baris periodik. Seed JSON juga dibangkitkan ulang dalam bentuk
baris periodik.

Contoh: IUP-028, 65, 2025, realisasi, `3.9;3.85` → periode 1 = 3,9;
periode 2 = 3,85.

## 5. Backend

### 5.1 `services/periode.py` (fungsi murni, tanpa FastAPI/SQL)

- `label(periodisitas, bulan_rilis, periode, tahun) -> str`

  | Kasus | Hasil |
  |---|---|
  | TAHUNAN, tanpa bulan | `2025` |
  | TAHUNAN, `bulan_rilis=[8]` | `Agustus 2025` |
  | SEMESTERAN/TRIWULANAN dengan bulan | `Maret 2025` |
  | SEMESTERAN tanpa bulan | `Semester 1 2025` |
  | TRIWULANAN tanpa bulan | `Triwulan III 2025` |
  | BULANAN | `Agustus 2025` |
  | Non-tahunan, baris `periode` NULL | `Tahun 2025 (rilis tidak tercatat)` |

- `pilihan_periode(periodisitas, bulan_rilis) -> list[(periode, teks)]` —
  sumber pilihan formulir, dengan aturan satu-bentuk yang sama ("Maret",
  "Semester 1", "Triwulan I", "Januari").
- `periksa_periode(periodisitas, jenis, periode) -> Penolakan | None` — target
  dan indikator TAHUNAN wajib `NULL`; realisasi non-tahunan wajib `1…N`.
- `periksa_bulan_rilis(periodisitas, bulan_rilis) -> Penolakan | None`.

Menggantikan `nilai.label_periode_tampil`, `verifikasi.label_periode`, dan
`verifikasi.PERIODE_SAH`/`baca_periode` (penguraian string kosong tetap).

### 5.2 Label memakai tahun asal data

`repositories/nilai.seri()` mengisi celah 2021–2025 dengan salinan nilai tahun
terdekat. Label dihitung dari **tahun asal** baris sumber, bukan tahun baris
pengisi — tanpa ini nilai 2023 bisa berlabel "Agustus 2025". Baris pengisi
membawa tahun asalnya (atribut transien), dan catatan "Menggunakan nilai
terdekat tahun 2023" tetap.

### 5.3 Kartu beranda (`services/beranda.py`) dan pemakai label lain

- Nilai: rilis terbaru di tahun terpilih (`seri_teramati` sudah memilih
  `periode` terbesar).
- Pembanding: dari `seri_teramati` (observasi nyata), baris tahun − 1 dengan
  `periode` sama. Tidak ada → `perubahan` dan `arah_perubahan` kosong.
- Field baru `pembanding_label` (mis. "Agustus 2024") di `IndikatorMakro` dan
  `KartuInsight` — aditif. Isinya label periode pembanding yang diharapkan;
  `perubahan` null menandai datanya belum ada. Kartu sasaran visi tidak
  menampilkan perubahan, jadi tidak membawanya.
- Bila nilai tahun terpilih berasal dari baris pengisi celah, pembanding dan
  `pembanding_label` dikosongkan: angkanya milik tahun lain.
- `explorer.py`, `capaian.py`, `insight.py` memakai `periode.label()`.

### 5.4 Usulan operator (`POST /api/v1/admin/usulan`)

- `periode` diperiksa terhadap indikatornya lewat `periksa_periode` (422 dengan
  pesan jelas, mis. "Tingkat kemiskinan dilaporkan per Maret dan September").
- `verifikasi.putuskan` tetap menulis satu baris dalam satu transaksi, tanpa
  `label_periode`.
- `ekspor.py` menambah kolom label periode di samping `periode`.
- Katalog formulir (`capaianExplorer`) menambah `periodisitas`, `bulan_rilis`,
  dan `pilihan_periode` (`[{periode, label}]`) — aditif. Label pilihan dirakit
  di server oleh `periode.pilihan_periode` supaya aturan satu-bentuk tidak
  ditulis ulang di frontend.

### 5.5 Penyesuaian lain

`scripts/migrasi_ke_skema_target.py` berhenti menulis `label_periode`.

## 6. Kontrak API

Aditif: `pembanding_label` pada kartu makro beranda dan kartu Insight; `periodisitas`, `bulan_rilis`, `pilihan_periode`
pada respons indikator/katalog. Semantik `periode` tidak berubah untuk 1/2,
rentang diperluas ke 12, validasi usulan menjadi per indikator (lebih ketat).
`tests/api/test_kontrak.py` dan `test_kontrak_openapi.py` diperbarui dalam
commit yang sama beserta alasannya.

## 7. Frontend

### 7.1 Aturan satuan — `frontend/src/lib/format.js`

Menggantikan `displayedUnit`. Dipakai kartu, tabel, tooltip grafik, peta.

| Satuan data | Akhiran angka | Baris keterangan | Perubahan |
|---|---|---|---|
| Persen (%), Persen terhadap PDRB (%), Persen RT (%) | `3,85%` | Satuan: Persen / Persen terhadap PDRB / Persen rumah tangga | `0,05 poin persen` |
| Persen (%) y-on-y | `2,57%` | Satuan: Persen, y-on-y | `0,05 poin persen` |
| Indeks skala 0–100 | `72,30 poin` | Satuan: Indeks (0–100) | `0,40 poin` |
| Indeks skala lain (0–1, 0–5, 0–10, 1–5, 0–300) | `0,38` | Satuan: Indeks (0–1) | `0,01` |
| Lainnya (Juta Rupiah, Tahun, Ribu Orang, kWh/kapita/tahun, m³/detik, …) | `208,21 juta rupiah` | Satuan: Juta Rupiah | dengan satuannya |
| Kosong | angka saja | Satuan belum ditetapkan | angka saja |

### 7.2 Kartu makro beranda dan kartu Insight (kartu sasaran visi: baris keterangan saja)

```
Tingkat Pengangguran Terbuka          IUP-028
Target 2025: 3,69%
3,85 %
Satuan: Persen · Agustus 2025
▼ 0,05 poin persen vs Agustus 2024
```

Tanpa pembanding: "Pembanding Agustus 2024 belum tersedia". Judul membuang
ekor satuan (sudah) dan ekor periode seperti "(Semester 1;Semester 2)" —
di tampilan saja, nama di data tidak diubah.

### 7.3 Explorer, Capaian, Detail, Metadata, peta

Judul detail memuat satuan lengkap termasuk indeks. Tooltip, peta, dan
statistik Capaian mengikuti §7.1 lewat `valueLabel`. Kotak tahun Explorer
memakai label baru.

### 7.4 Formulir usulan operator (`AdminPage.jsx`)

Pilihan periode dari `pilihan_periode` indikator terpilih: tahunan/target →
disembunyikan; semesteran dengan bulan → "Maret" / "September"; semesteran
tanpa bulan → "Semester 1" / "Semester 2"; triwulanan → "Triwulan I–IV" atau
nama bulan; bulanan → Januari–Desember. Pilihan statis "Semester 1/2" dihapus.
Kolom nilai menyebut satuannya ("Nilai realisasi (%)"). Petunjuk diperbarui.

### 7.5 `IndikatorManager.jsx`

Pilihan `periodisitas` dan satu pilihan bulan opsional per periode untuk
`bulan_rilis`, divalidasi seperti server.

## 8. Di luar cakupan

- Unggah massal operator dan unggah workbook admin tetap menulis nilai tahunan
  (indikator non-tahunan tampil "rilis tidak tercatat"). Baris periodik masuk
  lewat usulan satuan dan pemecahan §4.4.
- Periodisitas multi-tahunan (3/5/10 tahunan) tidak dimodelkan; diperlakukan
  TAHUNAN dengan label tahun data.
- Pewarnaan perubahan berdasar `arah_baik` (catatan lama di `format.js`).

## 9. Pengujian (TDD)

| Lapisan | Cakupan |
|---|---|
| Unit backend | `periode.label` semua baris tabel §5.1 termasuk tahun asal pengisi celah; `pilihan_periode` tanpa bentuk gabungan; `periksa_periode` (target, tahunan, rentang); `periksa_atribut_periode`; pemecah teks `a;b` (cocok/tidak cocok); `test_arsitektur.py` tetap hijau. |
| Integrasi | Migrasi 0005 naik-turun (SQLite + PostgreSQL CI); downgrade menolak `periode > 4`; CLI idempoten, tidak menyentuh baris ber-`usulan_id`, tidak menimpa satuan editan admin; unggah ulang workbook tidak mengosongkan kolom baru; verifikasi menulis satu baris periodik. |
| API | Kartu TPT: nilai 3,85, label "Agustus 2025", `pembanding_label` "Agustus 2024", perubahan −0,05; kemiskinan: "Tahun 2025 (rilis tidak tercatat)"; semesteran tanpa bulan: "Semester 2 2025"; 422 usulan: periode di luar rentang, periode pada target, periode kosong pada realisasi berkala; kontrak + OpenAPI. |
| Frontend (Vitest) | `format.js` semua baris §7.1; `MacroCards` keterangan + pembanding; formulir operator (bulan / urutan / tersembunyi); validasi `IndikatorManager`. |

## 10. Selesai bila

1. Setelah `alembic upgrade head` dan `cli perbarui-periode-satuan` pada basis
   data lokal: 86/86 indikator punya `satuan` dan `periodisitas`; tidak ada
   `nilai_teks` berisi `;` pada indikator non-tahunan; kartu TPT di beranda
   menampilkan "3,85%", "Satuan: Persen · Agustus 2025", dan
   "▼ 0,05 poin persen vs Agustus 2024" — diperiksa di Chrome.
2. Gerbang CI hijau lokal: `ruff check .`, `ruff format --check .`,
   `mypy backend src`, `pytest --cov=backend/app --cov=src --cov-fail-under=80`,
   Alembic naik-turun, `pnpm lint`, `pnpm test`, `pnpm build`.

## 11. Berkas tersentuh

Backend: `models/enums.py`, `models/indikator.py`, `models/tata_kelola.py`,
`alembic/versions/0005_periodisitas_indikator.py`, `services/periode.py` (baru),
`services/nilai.py`, `services/verifikasi.py`, `services/beranda.py`,
`services/explorer.py`, `services/capaian.py`, `services/insight.py`,
`services/indikator.py`, `services/ekspor.py`, `repositories/nilai.py`,
`routers/usulan.py`, `schemas/beranda.py`, `schemas/capaian.py`,
`schemas/indikator.py`, `cli.py`, `data/indikator_seed.json`.
ETL/skrip: `src/etl/config/atribut_indikator.yaml` (baru), `src/etl/units.py`,
`src/etl/database.py`, `scripts/ekspor_seed_indikator.py`,
`scripts/migrasi_ke_skema_target.py`.
Frontend: `lib/format.js`, `components/home/MacroCards.jsx`,
`pages/HomePage.jsx`, `pages/InsightPage.jsx`, `pages/IndicatorExplorerPage.jsx`,
`pages/CapaianPage.jsx`, `pages/AdminPage.jsx`,
`components/admin/IndikatorManager.jsx`, `components/explorer/MetadataModal.jsx`.
Dokumen: `AGENTS.md` (bagian "Satu tabel fakta": makna `periode`).
