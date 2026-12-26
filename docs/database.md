# SEBATIK database

## Overview

Application schema is maintained by `backend/alembic/versions` and `backend/app/models/`. Single installs use SQLite; Compose/CI use PostgreSQL 16 with psycopg. SQLAlchemy 2 uses `Numeric(20,6)` and facts are read as floats to keep JSON values numeric. The SQLite staging schema from `src/etl/load/writer.py` is legacy and must not be used as the application database.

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

| Table/model | Key and purpose |
|---|---|
| `indikator` / `Indikator` | Indicator ID primary key; category, number, name, classification, owner, proxy, source, direction/status and frequency |
| `metadata_indikator` / `MetadataIndikator` | Indicator PK/FK with cascade; definitions, formulas, interpretation, page and review marker |
| `wilayah` / `Wilayah` | Area-code PK and province/district/city hierarchy |
| `nilai_indikator` / `NilaiIndikator` | ID PK, indicator/area/proposal FKs; year, type, period, value, source, status and timestamps |
| `ketersediaan_wilayah` / `KetersediaanWilayah` | Indicator + area PK; explicit availability claim |
| `pengguna` / `Pengguna` | ID PK; unique username, Argon2 hash, role, area and status |
| `usulan_nilai` / `UsulanNilai` | Proposal PK and indicator/user/area FKs; value, period, source, status and actors |
| `bukti_dukung` / `BuktiDukung` | Evidence PK and proposal FK; path, MIME, size and checksum; content is on filesystem |
| `usulan_massal` / `UsulanMassal` | PK, one archive/decision, area, actors, checksum and diff |
| `usulan_massal_bukti` / `BuktiMassal` | Evidence metadata PK and bulk-proposal FK |
| `unggahan_excel` / `UnggahanExcel` | Upload PK, archive, checksum, status, diff and decision |
| `log_perubahan` / `LogPerubahan` | Append-only old/new value and provenance audit |
| `log_aktivitas` / `LogAktivitas` | Append-only administrative audit |
| `snapshot_ketersediaan` / `SnapshotKetersediaan` | Indicator + snapshot-date PK |
| `penugasan_pic` / `PenugasanPic` | ID PK, indicator FK and private PIC name |

See [data dictionary](kamus-data.md). Public API aliases `opd_penanggung_jawab` and `sumber_sheet` remain stable although model columns are `opd_pengampu` and `sumber`.

## Enums

`backend/app/models/enums.py` defines ADMIN/OPERATOR/VERIFIKATOR/PENGUNJUNG, proposal statuses, actual/target types, NAIK/TURUN and annual/semiannual/quarterly/monthly frequencies. Province area is `KODE_PROVINSI=65`, not NULL.

## Indexing strategy

`uq_nilai_indikator_tahunan` uniquely indexes indicator, area, year and type WHERE period IS NULL. `uq_nilai_indikator_periodik` includes period WHERE it IS NOT NULL. Both partial indexes are necessary on SQLite/PostgreSQL because a normal unique index permits duplicate NULL periods. Other indexes cover indicator/area/type/year series, year/type/status, proposal provenance, classification and audit time; do not replace them with a single generic index.

## Migrations

| Revision | Change |
|---|---|
| `0001_baseline` | Consolidated schema, constraints and indexes |
| `0002_seed_wilayah` | Province and five districts/cities |
| `0003_kode_sdgs_text` | `kode_sdgs` becomes Text |
| `0004_usulan_massal` | Bulk proposals and evidence |
| `0005_periodisitas_indikator` | Indicator frequency and release month |
| `0006_penolakan_unggahan` | Upload rejection reason and time |
| `0007_diperbarui_pada` | Fact update time distinct from verification |

Revision IDs come from migration files and can differ from filenames. Run from root:

```sh
python -m alembic -c backend/alembic.ini current
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini revision --autogenerate -m "uraian perubahan"
```

Review generated migrations and use `batch_alter_table` for SQLite changes; `render_as_batch` does not repair handwritten operations. CI tests PostgreSQL upgrades and downgrades. Downgrade 0003 may reject long SDG descriptions to avoid truncation.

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

Account/area seeding is idempotent and does not replace existing passwords; a newly generated password is shown once and must be changed. Two operators per area use `operator.<kode>.<1|2>`. The indicator seed uses `backend/app/data/indikator_seed.json`, not office sources; its 86 indicators/metadata and 665 facts describe fixtures, not production. It does not set favorable direction. Run period/unit backfill after revision 0005; do not overwrite admin-selected units, frequency or release month.

## Data access rules

Repositories own queries; routers do not issue SQL. Public users see approved values, operators are area-scoped, and verifiers cannot decide their own proposals. Individual approval writes exactly one fact with status and audit in one transaction; bulk approval makes one decision for the entire file. Loaders protect facts with `usulan_id`, including identical annual/periodic values, preserving provenance.

NULL period is annual; 1–N is the position within the configured frequency. DB constraints limit 1–12 while services enforce frequency-specific limits. NULL frequency means unset and is treated as annual, not an explicit admin choice. Labels derive from release month/period rather than stored combined labels. Skip unchanged values to preserve update timestamps and count actual writes. Partial master values do not delete old facts. Never expose private PIC, password hashes or filesystem paths publicly.

## Migration notes

Legacy `ISV-01` differs from master `ISV-001`; do not infer mappings from names or IDs. The transfer script reads legacy SQLite read-only, merges natural keys and provenance, aligns PostgreSQL sequences and rolls back on verification failure:

```sh
python scripts/migrasi_ke_skema_target.py --periksa
python scripts/migrasi_ke_skema_target.py --jalankan
```

A backup and operator approval are required before `--jalankan`; see [operations](operations.md). Missing direction remains unverified until an admin corrects it using `PUT /api/v1/arah-baik/{id_indikator}`. Returning to old SQLite does not automatically copy later PostgreSQL writes.
