# Basis data SEBATIK

## Overview

Schema aplikasi dikelola backend/alembic/versions dan model backend/app/models/. SQLite untuk pemasangan tunggal; PostgreSQL 16 Compose/CI dengan psycopg. SQLAlchemy 2 (constraints >=2.0,<3) memakai Numeric(20,6); fakta dibaca float agar JSON angka tidak berubah menjadi string Decimal. SQLite staging dari src/etl/load/writer.py adalah schema legacy tersendiri, tidak boleh dipasang sebagai DB aplikasi.

## Entity relationship diagram

```mermaid
erDiagram
  WILAYAH ||--o{ NILAI_INDIKATOR : wilayah
  INDIKATOR ||--o{ NILAI_INDIKATOR : fakta
  INDIKATOR ||--o| METADATA_INDIKATOR : metadata
  PENGGUNA ||--o{ USULAN_NILAI : mengusulkan
  USULAN_NILAI ||--o{ BUKTI_DUKUNG : bukti
  USULAN_NILAI ||--o{ NILAI_INDIKATOR : provenans
  PENGGUNA ||--o{ USULAN_MASSAL : mengusulkan
  USULAN_MASSAL ||--o{ USULAN_MASSAL_BUKTI : bukti
  WILAYAH ||--o{ KETERSEDIAAN_WILAYAH : klaim
  INDIKATOR ||--o{ SNAPSHOT_KETERSEDIAAN : riwayat
  INDIKATOR ||--o{ PENUGASAN_PIC : privat
```

## Tables

| Tabel/model | Kunci dan fungsi |
|---|---|
| indikator / Indikator | PK id_indikator, master kategori/nomor/nama, klasifikasi, pemilik, proxy, sumber, arah/status, periodisitas/bulan_rilis |
| metadata_indikator / MetadataIndikator | PK sekaligus FK indikator cascade; definisi, rumus mentah/LaTeX, interpretasi, halaman, penanda manual |
| wilayah / Wilayah | PK kode; hierarki provinsi/kabupaten/kota |
| nilai_indikator / NilaiIndikator | PK id; FK indikator/wilayah/usulan; tahun, jenis, periode, nilai/teks, sumber/status, waktu verifikasi/pembaruan |
| ketersediaan_wilayah / KetersediaanWilayah | PK indikator + wilayah; klaim eksplisit tersedia/tidak tersedia, bukan inferensi angka |
| pengguna / Pengguna | PK id, username unik, hash Argon2, peran/wilayah, aktif, harus_ganti_password |
| usulan_nilai / UsulanNilai | PK id, FK indikator/pengguna/wilayah; angka, target/realisasi, periode, sumber, status, pengusul/verifikator |
| bukti_dukung / BuktiDukung | PK id, FK usulan cascade; nama/path/MIME/ukuran/checksum; isi di filesystem |
| usulan_massal / UsulanMassal | PK id; satu arsip/satu keputusan, wilayah/pengusul/verifikator, checksum, diff dan alasan |
| usulan_massal_bukti / BuktiMassal | PK id, FK massal cascade; metadata berkas bukti |
| unggahan_excel / UnggahanExcel | PK id; arsip/checksum/status/diff/pengunggah, persetujuan atau alasan/waktu penolakan |
| log_perubahan / LogPerubahan | PK id; audit append-only field lama/baru/sumber/referensi |
| log_aktivitas / LogAktivitas | PK id; audit administratif append-only |
| snapshot_ketersediaan / SnapshotKetersediaan | PK indikator + tanggal_snapshot |
| penugasan_pic / PenugasanPic | PK id, FK indikator cascade; nama PIC privat |

Lihat [kamus data](kamus-data.md) untuk istilah. Nama API lama opd_penanggung_jawab dan sumber_sheet dipertahankan dalam proyeksi kontrak, sedangkan kolom model adalah opd_pengampu dan sumber.

## Enums

backend/app/models/enums.py adalah sumber: ADMIN/OPERATOR/VERIFIKATOR/PENGUNJUNG; MENUNGGU_VERIFIKASI/DISETUJUI/DITOLAK; jenis realisasi/target; NAIK/TURUN; TAHUNAN/SEMESTERAN/TRIWULANAN/BULANAN. Wilayah provinsi memakai konstanta KODE_PROVINSI=65, bukan NULL.

## Indexing strategy

Fakta tahunan unik melalui uq_nilai_indikator_tahunan pada (id_indikator,wilayah_kode,tahun,jenis) WHERE periode IS NULL. Fakta periodik unik melalui uq_nilai_indikator_periodik pada lima kolom termasuk periode WHERE periode IS NOT NULL. UNIQUE biasa dengan NULL akan membiarkan duplikat tahunan; kedua indeks wajib berlaku di SQLite/PostgreSQL.

Indeks seri memakai indikator/wilayah/jenis/tahun; indeks tahun mencakup jenis/status; indeks usulan menjaga penelusuran provenans. Model juga mengindeks kategori/kelompok_makro/status indikator dan waktu audit. Jangan mengganti dengan satu indeks generik.

## Migrations

| Revisi | Perubahan |
|---|---|
| 0001_baseline | Schema konsolidasi, constraint dan indeks |
| 0002_seed_wilayah | Provinsi dan lima kabupaten/kota |
| 0003_kode_sdgs_text | kode_sdgs menjadi Text |
| 0004_usulan_massal | Usulan massal dan bukti |
| 0005_periodisitas_indikator | periodisitas/bulan_rilis indikator |
| 0006_penolakan_unggahan | Alasan dan waktu penolakan unggahan |
| 0007_diperbarui_pada | Waktu pembaruan fakta, terpisah dari verifikasi |

Nama revision ID dibaca dari berkas migrasi (nama berkas 0001_baseline_skema_konsolidasi.py dan 0003_perluas_kode_sdgs.py berbeda dari ID). Jalankan dari root:

```sh
python -m alembic -c backend/alembic.ini current
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini revision --autogenerate -m "uraian perubahan"
```

Tinjau hasil autogenerate, gunakan batch_alter_table untuk perubahan SQLite; render_as_batch tidak memperbaiki operasi handwritten otomatis. CI menjalankan upgrade head/downgrade base pada PostgreSQL. Downgrade 0003 dapat menolak uraian SDGs panjang agar data tidak dipotong.

## Seeding

```sh
python -m backend.app.cli seed --tampilkan-sandi
python -m backend.app.cli seed-indikator
python -m backend.app.cli periksa
python -m backend.app.cli perbarui-klasifikasi
python -m backend.app.cli perbarui-periode-satuan
python -m backend.app.cli perbarui-kelompok-makro
python -m scripts.perbarui_rumus_latex
```

Seed akun/wilayah idempoten dan tidak mengganti sandi lama; sandi baru ditampilkan sekali dan wajib diganti. Dua operator per wilayah berpola operator.<kode>.<1|2>. Seed indikator memakai fixture backend/app/data/indikator_seed.json, tidak sumber kantor; saat ini 86 indikator/metadata dan 665 fakta fixture, bukan angka jumlah data produksi. Fixture tidak menetapkan arah baik. Jalankan backfill periode/satuan setelah upgrade head (butuh revisi 0005). Kolom satuan/periodisitas/bulan rilis yang telah dipilih admin tidak ditimpa backfill/upload.

## Aturan akses data

Query melalui repository; router tidak SQL. Publik membaca nilai disetujui, operator dibatasi wilayah dan tidak memutus usulan sendiri. Keputusan usulan tunggal menulis tepat satu fakta dalam transaksi status/audit; massal satu keputusan untuk seluruh berkas. Loader melindungi fakta ber-usulan_id pada tahunan maupun periodik, termasuk angka identik, menjaga sumber/provenans.

periode NULL berarti tahunan; 1..N adalah urutan dalam periodisitas (semester 1–2, triwulan 1–4, bulan 1–12). Constraint DB membatasi 1–12; service memeriksa rentang sesuai periodisitas. NULL periodisitas berarti belum ditetapkan, diperlakukan tahunan; bukan pilihan admin eksplisit. Label diturunkan dari bulan_rilis atau nomor periode, tidak gabungan label yang disimpan.

Nilai tak berubah dilewati untuk menjaga waktu pembaruan; jumlah dimuat menghitung tulisan nyata. Nilai master parsial tidak berarti hapus fakta lama. PIC privat, hash password dan path berkas tidak boleh diserialisasi publik.

## Migration notes

Daftar legacy ISV-01 berbeda dari master ISV-001; jangan memetakan berdasarkan ID/nama secara asal. Skrip pemindahan membaca SQLite lama mode ro, menggabungkan kunci fakta alami dan provenans, menyelaraskan sequence PostgreSQL, membatalkan transaksi bila verifikasi gagal:

```sh
python scripts/migrasi_ke_skema_target.py --periksa
python scripts/migrasi_ke_skema_target.py --jalankan
```

Backup dan persetujuan operator wajib sebelum langkah --jalankan; [operasional](operations.md). Arah yang tidak terbawa tetap belum terverifikasi; admin mengoreksi melalui PUT /api/v1/arah-baik/{id_indikator}. Rollback ke SQLite lama tidak menyalin penulisan baru PostgreSQL otomatis.
