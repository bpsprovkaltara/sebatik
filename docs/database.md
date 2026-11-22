# SEBATIK Database

## Overview

The app schema is managed by backend/alembic/versions and the models in backend/app/models/. SQLite for a single installation; PostgreSQL 16 in Compose/CI with psycopg. SQLAlchemy 2 (constraints >=2.0,<3) uses Numeric(20,6); facts are read as float so that JSON numbers do not turn into Decimal strings. The SQLite staging from src/etl/load/writer.py is a separate legacy schema and must not be installed as the app DB.

## Entity relationship diagram

```mermaid
erDiagram
  WILAYAH ||--o{ NILAI_INDIKATOR : region
  INDIKATOR ||--o{ NILAI_INDIKATOR : fact
  INDIKATOR ||--o| METADATA_INDIKATOR : metadata
  PENGGUNA ||--o{ USULAN_NILAI : proposes
  USULAN_NILAI ||--o{ BUKTI_DUKUNG : evidence
  USULAN_NILAI ||--o{ NILAI_INDIKATOR : provenance
  PENGGUNA ||--o{ USULAN_MASSAL : proposes
  USULAN_MASSAL ||--o{ USULAN_MASSAL_BUKTI : evidence
  WILAYAH ||--o{ KETERSEDIAAN_WILAYAH : claim
  INDIKATOR ||--o{ SNAPSHOT_KETERSEDIAAN : history
  INDIKATOR ||--o{ PENUGASAN_PIC : private
```

## Tables

| Table/model | Keys and purpose |
|---|---|
| indikator / Indikator | PK id_indikator, master category/number/name, classification, owner, proxy, source, direction/status, periodicity/bulan_rilis |
| metadata_indikator / MetadataIndikator | PK and also FK to indikator, cascade; definition, raw/LaTeX formula, interpretation, page, manual marker |
| wilayah / Wilayah | PK code; province/regency/city hierarchy |
| nilai_indikator / NilaiIndikator | PK id; FK indikator/wilayah/usulan; year, type, period, value/text, source/status, verification/update time |
| ketersediaan_wilayah / KetersediaanWilayah | PK indicator + region; an explicit available/not-available claim, not an inference from numbers |
| pengguna / Pengguna | PK id, unique username, Argon2 hash, role/region, active, harus_ganti_password |
| usulan_nilai / UsulanNilai | PK id, FK indikator/pengguna/wilayah; number, target/realization, period, source, status, proposer/verifier |
| bukti_dukung / BuktiDukung | PK id, FK usulan cascade; name/path/MIME/size/checksum; contents on the filesystem |
| usulan_massal / UsulanMassal | PK id; one archive/one decision, region/proposer/verifier, checksum, diff, and reason |
| usulan_massal_bukti / BuktiMassal | PK id, FK massal cascade; evidence file metadata |
| unggahan_excel / UnggahanExcel | PK id; archive/checksum/status/diff/uploader, approval or rejection reason/time |
| log_perubahan / LogPerubahan | PK id; append-only audit of old/new field/source/reference |
| log_aktivitas / LogAktivitas | PK id; append-only administrative audit |
| snapshot_ketersediaan / SnapshotKetersediaan | PK indicator + tanggal_snapshot |
| penugasan_pic / PenugasanPic | PK id, FK indikator cascade; private PIC name |

See the [data dictionary](kamus-data.md) for terms. The old API names opd_penanggung_jawab and sumber_sheet are kept in the contract projection, while the model columns are opd_pengampu and sumber.

## Enums

backend/app/models/enums.py is the source: ADMIN/OPERATOR/VERIFIKATOR/PENGUNJUNG; MENUNGGU_VERIFIKASI/DISETUJUI/DITOLAK; realization/target type; NAIK/TURUN; TAHUNAN/SEMESTERAN/TRIWULANAN/BULANAN. The province uses the constant KODE_PROVINSI=65, not NULL.

## Indexing strategy

Annual facts are unique through uq_nilai_indikator_tahunan on (id_indikator,wilayah_kode,tahun,jenis) WHERE periode IS NULL. Periodic facts are unique through uq_nilai_indikator_periodik on five columns including periode WHERE periode IS NOT NULL. A plain UNIQUE with NULL would let annual duplicates through; both indexes must apply in SQLite/PostgreSQL.

The series index uses indicator/region/type/year; the year index covers type/status; the proposal index keeps provenance tracing. The model also indexes the indicator category/kelompok_makro/status and the audit time. Do not replace them with one generic index.

## Migrations

| Revision | Change |
|---|---|
| 0001_baseline | Consolidated schema, constraints, and indexes |
| 0002_seed_wilayah | Province and five regencies/cities |
| 0003_kode_sdgs_text | kode_sdgs becomes Text |
| 0004_usulan_massal | Bulk proposals and evidence |
| 0005_periodisitas_indikator | Indicator periodicity/bulan_rilis |
| 0006_penolakan_unggahan | Upload rejection reason and time |
| 0007_diperbarui_pada | Fact update time, separate from verification |

Revision ID names are read from the migration files (the file names 0001_baseline_skema_konsolidasi.py and 0003_perluas_kode_sdgs.py differ from the IDs). Run from the root:

```sh
python -m alembic -c backend/alembic.ini current
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini revision --autogenerate -m "uraian perubahan"
```

Review the autogenerate result, use batch_alter_table for SQLite changes; render_as_batch does not automatically fix handwritten operations. CI runs upgrade head/downgrade base on PostgreSQL. The 0003 downgrade may refuse long SDGs descriptions so that data is not truncated.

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

The account/region seed is idempotent and does not replace old passwords; a new password is shown once and must be changed. Two operators per region follow the pattern operator.<code>.<1|2>. The indicator seed uses the fixture backend/app/data/indikator_seed.json, not the office source; at the moment 86 indicators/metadata and 665 fixture facts, not a count of production data. The fixture does not set the good direction. Run the period/unit backfill after upgrade head (needs revision 0005). The unit/periodicity/bulan rilis columns that an admin has chosen are not overwritten by the backfill/upload.

## Data access rules

Queries go through repositories; routers have no SQL. The public reads approved values, an operator is limited to their region and does not decide their own proposal. A single proposal decision writes exactly one fact in a status/audit transaction; a bulk proposal is one decision for the whole file. The loader protects facts with a usulan_id, annual and periodic, including identical numbers, and keeps the source/provenance.

periode NULL means annual; 1..N is the order within the periodicity (semester 1–2, quarter 1–4, month 1–12). The DB constraint limits it to 1–12; the service checks the range according to the periodicity. A NULL periodicity means not yet set, treated as annual; it is not an explicit admin choice. The label is derived from bulan_rilis or the period number, not a combined label that is stored.

Unchanged values are skipped to keep the update time; the loaded count counts real writes. A partial master value does not mean deleting an old fact. The private PIC, password hash, and file paths must not be serialized publicly.

## Migration notes

The legacy list ISV-01 differs from the master ISV-001; do not map by ID/name carelessly. The transfer script reads the old SQLite in ro mode, merges the natural fact key and provenance, aligns the PostgreSQL sequences, and cancels the transaction if verification fails:

```sh
python scripts/migrasi_ke_skema_target.py --periksa
python scripts/migrasi_ke_skema_target.py --jalankan
```

A backup and operator approval are required before the --jalankan step; [operations](operations.md). A direction that did not carry over stays unverified; an admin corrects it through PUT /api/v1/arah-baik/{id_indikator}. A rollback to the old SQLite does not automatically copy new PostgreSQL writes.
