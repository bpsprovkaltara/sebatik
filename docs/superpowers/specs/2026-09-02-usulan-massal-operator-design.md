# Spec: Usulan Massal Operator & Mekanisme Penentuan Target

Tanggal: 2026-09-02
Status: Disetujui (sesi brainstorming)
Sumber kebutuhan: `data/raw/Pemenuhan Data ISV-IUP Kabupaten_Kota.xlsx`

## 1. Latar masalah

Saat ini operator kab/kota hanya bisa mengirim nilai realisasi **satu per satu**
lewat `POST /api/v1/admin/usulan`, sementara workbook "Pemenuhan Data" yang
mereka isi berisi realisasi 2021–2025, target 2025–2029 + 2045, ketersediaan,
dan sumber untuk ~86 indikator sekaligus. Aturan lama juga melarang operator
menyentuh nilai target (`periksa_pengusulan` menolak 403), padahal target
kab/kota justru diisi operator di workbook itu.

Workbook aslinya berisi 5 sheet (satu per kab/kota: `6501`–`6504`, `6571`)
dengan data tidak bersih: desimal campur koma/titik (`2,44` vs `154.01`),
spasi buntut (`"334,38 "`), sel ketersediaan kosong.

## 2. Keputusan desain (terkunci selama sesi)

| # | Keputusan |
|---|---|
| 1 | **1 berkas = 1 keputusan verifikasi.** Verifikator melihat pratinjau diff satu berkas, satu keputusan DISETUJUI/DITOLAK untuk seluruh nilai di dalamnya. |
| 2 | **Operator boleh mengusulkan target** untuk wilayahnya (realisasi dan target), tetap lewat verifikator. Target provinsi (`65`) tetap otoritas admin/ETL. |
| 3 | **Bukti wajib**: operator melampirkan minimal satu berkas pendukung tambahan saat unggah massal (di luar berkas nilai itu sendiri). |
| 4 | **Kolom Ketersediaan Data & Sumber Data ikut diimpor** — butuh tabel baru `ketersediaan_wilayah` karena `services/ketersediaan.py` saat ini murni perhitungan slot, bukan status tersimpan. |
| 5 | **Template unduhan per wilayah**: aplikasi menyediakan `.xlsx` prefill 86 indikator, 1 sheet milik kode wilayah operator. Saat unggah, hanya sheet milik wilayah operator yang diproses; sheet lain diabaikan. |
| 6 | **Pendekatan A — batch sebagai unit** (cermin pola `unggahan_excel`): tabel header `usulan_massal` menyimpan arsip + ringkasan diff; nilai di-parse ulang saat keputusan; TIDAK fan-out ke `usulan_nilai`. |

## 3. Model data

### 3.1 Tabel baru (migrasi Alembic)

**`usulan_massal`**

| Kolom | Tipe | Catatan |
|---|---|---|
| id | Integer PK autoincrement | mengikuti pola `unggahan_excel` |
| pengusul_id | FK pengguna.id | operator |
| wilayah_kode | FK wilayah.kode | terkunci dari profil operator |
| nama_file_asli | Text | provenance |
| path_arsip | Text | berkas tersimpan di arsip |
| status | String(24) | reuse `StatusVerifikasi`: MENUNGGU_VERIFIKASI / DISETUJUI / DITOLAK |
| ringkasan_diff | Text (JSON) | struktur §3.3 |
| alasan_penolakan | Text, nullable | wajib bila DITOLAK |
| verifikator_id | FK pengguna.id, nullable | |
| dibuat_pada / diputus_pada | DateTime(timezone) | |

**`usulan_massal_bukti`** — cermin `bukti_usulan`: `massal_id` FK, nama_file,
path_file, mime_type, ukuran, checksum_sha256.

**`ketersediaan_wilayah`** — PK komposit (id_indikator, wilayah_kode);
status `TERSEDIA`/`TIDAK_TERSEDIA` (String, nilai enum baru di
`models/enums.py`), sumber Text, diubah_pada. Rumah baru kolom
"Ketersediaan Data" per wilayah.

### 3.2 Baris `nilai_indikator` hasil batch

- `status_verifikasi = DISETUJUI`, `sumber` dari kolom Sumber Data baris.
- `usulan_id` tetap NULL (nilai tidak lahir dari `usulan_nilai`).
- Upsert lewat kunci alami (id_indikator, wilayah_kode, tahun, jenis, periode
  NULL) — batch lebih baru **boleh mengoreksi** nilai hasil batch/usulan lama.

### 3.3 Struktur ringkasan diff

```json
{
  "wilayah": "6501",
  "nilai_baru":  [{"id": "ISV-001", "tahun": 2024, "jenis": "realisasi", "nilai": 209.057}],
  "nilai_berubah": [{"id": "...", "tahun": 0, "jenis": "...", "lama": 0, "baru": 0, "asal": "usulan#12|null"}],
  "ketersediaan_baru": [{"id": "ISV-002", "status": "TIDAK_TERSEDIA"}],
  "ringkasan": {"baris": 86, "nilai": 214, "berubah": 31, "ketersediaan": 86}
}
```

Nilai lama yang berasal dari usulan satuan / batch sebelumnya **dilaporkan
dengan asalnya di pratinjau, tidak diblokir** — koreksi atas koreksi sah,
verifikator yang menilai. (Berbeda dari unggahan admin yang memblokir.)

## 4. Alur tata kelola

```
OPERATOR                                VERIFIKATOR (provinsi, bukan pengusul)
1. unduh template (1 sheet wilayahnya)
2. isi nilai + unggah .xlsx + WAJIB >=1 lampiran bukti
   -> validasi ekstensi/ukuran (reuse unggahan.py)
   -> arsipkan berkas
   -> parse sheet wilayah + validasi keras
   -> susun diff vs nilai wilayah berlaku
   -> status MENUNGGU_VERIFIKASI         3. lihat antrean + pratinjau diff
                                           + unduh bukti
                                           4. SATU keputusan:
DISETUJUI -> parse ulang arsip, SATU transaksi:
   upsert nilai_indikator (realisasi+target)
   upsert ketersediaan_wilayah
   catat_perubahan per nilai (sumber "unggah_massal", referensi batch id)
   catat_aktivitas
DITOLAK -> alasan wajib, angka publik tak berubah
```

Aturan keputusan reuse `periksa_keputusan` dari `services/verifikasi.py`
(verifikator tingkat provinsi; pengusul tak boleh memverifikasi usulannya
sendiri).

Validasi keras saat unggah (berkas dikembalikan untuk diperbaiki, bukan
diskip diam-diam): ID indikator tak dikenal, angka tak terparse, sheet
wilayah operator tidak ada.

## 5. Parser ETL

Lokasi: `src/etl/transform/pemenuhan.py`, fungsi
`transformasi_pemenuhan(isi_bytes, wilayah_kode, nama_asli)` → dataset
`{"nilai": [{id, tahun, jenis, nilai, sumber}], "ketersediaan": [{id, status, sumber}]}`.

- Hanya sheet bernama sama dengan kode wilayah pengunggah yang dibaca.
- Header 2 tingkat: baris 1 grup (Realisasi/Target/Ketersediaan/Sumber),
  baris 2 tahun (`2021`..`2025`, `Target 2045`).
- **Peta kolom + rentang tahun di `src/etl/config/workbook.yaml`** bagian
  `pemenuhan:` — aturan repo melarang nomor kolom/baris di kode.
- Normalisasi: desimal koma→titik; trim spasi; ketersediaan string bebas →
  TERSEDIA/TIDAK_TERSEDIA/None (fuzzy: mengandung "tidak" → TIDAK_TERSEDIA);
  sel kosong = tidak ada nilai.

## 6. Perubahan aturan verifikasi

`services/verifikasi.py::periksa_pengusulan` — hapus cabang
`Peran.OPERATOR and jenis != REALISASI → 403`. Operator kini boleh realisasi
DAN target, tetap terkunci ke `wilayah_kode`-nya (tidak pernah bisa menulis
wilayah `65`). Form usulan satuan di frontend ikut membuka pilihan jenis.

## 7. API

Router `backend/app/routers/usulan_massal.py`, service
`services/usulan_massal.py`, schemas `schemas/usulan_massal.py`,
query di `repositories/tata_kelola.py`. Arah lapisan tetap
router → service → repository → model; `text()` hanya di repo.

| Endpoint | Peran | Fungsi |
|---|---|---|
| `GET /api/v1/usulan-massal/template` | OPERATOR | unduh `.xlsx` prefill (FileResponse) |
| `POST /api/v1/usulan-massal` | OPERATOR | unggah berkas + `bukti[]` wajib ≥1 → pratinjau |
| `GET /api/v1/usulan-massal` | OP/VF/ADM | daftar (operator hanya miliknya) |
| `GET /api/v1/usulan-massal/{id}` | OP/VF/ADM | detail + diff |
| `GET /api/v1/usulan-massal/{id}/bukti` | OP/VF/ADM | daftar bukti |
| `GET /api/v1/usulan-massal/{id}/bukti/{bukti_id}` | OP/VF/ADM | unduh bukti |
| `POST /api/v1/usulan-massal/{id}/verifikasi` | VERIFIKATOR | satu keputusan |

Setiap endpoint JSON memakai `response_model` skema bernama (kontrak
`tests/api/test_kontrak_openapi.py`).

## 8. Frontend

- Komponen baru `frontend/src/components/admin/ImportMassal.jsx` dipasang di
  `AdminPage.jsx`:
  - kartu operator: unduh template → unggah + lampiran wajib → riwayat batch
    (status, ringkasan diff);
  - kartu verifikator: antrean batch → pratinjau diff (baru/berubah/asal) +
    bukti → setujui/tolak + alasan.
- API client di `frontend/src/api/endpoints.js` (tanpa `fetch` langsung).
- Form usulan satuan: pilihan `jenis` dibuka untuk operator.

## 9. Testing

- **Unit**: parser dengan fixture kotor (koma, spasi, kosong, sheet asing,
  ID tak dikenal); aturan baru `periksa_pengusulan` (operator+target boleh,
  verifikator luar provinsi tetap ditolak).
- **API kontrak**: `response_model` semua endpoint baru.
- **Integrasi**: unggah→setuju→nilai wilayah muncul & `ketersediaan_wilayah`
  terisi; tolak→angka tak berubah; batch kedua mengoreksi batch pertama;
  unggah tanpa bukti → 422; operator A tak bisa memproses sheet wilayah B.
- **Frontend**: vitest render kartu + alur.
- Tes arsitektur `tests/unit/test_arsitektur.py` berjalan otomatis atas
  berkas baru.

## 10. Di luar cakupan

- Perubahan aturan unggahan massal admin (tetap provinsi-saja).
- Edit/hapus butir batch per baris — koreksi lewat unggah ulang.
- Impor target provinsi oleh operator (tetap admin/ETL).
