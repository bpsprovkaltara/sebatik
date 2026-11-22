# SEBATIK ETL and data updates

## Data path boundaries

The office sources are in data/raw/ and private results in data/processed/; neither goes into Git. The app path uses the 86 three-digit master IDs and the dataset sebatik.database/v1. The legacy pipeline src.etl.pipeline builds a staging SQLite with two-digit IDs and overwrites the target file: do not point --db at the app DB. The PDF is only a source zone, not a production loader input.

The two production paths use the same validasi_dataset: a controlled-release CLI for bootstrap/cutover, and the admin UI .xlsx for routine updates. The UI does not accept JSON; the CLI accepts classified JSON or Excel and then produces a dataset. Transformed data does not go into Git; review checks the manifest/checksum and contract changes through an internal channel with restricted access.

## Provenance and parsers

The row/column/year mapping is in src/etl/config/workbook.yaml (1-based numbers, kolom_akhir inclusive). The legacy source order: Rakor ISV IUP Kaltara 202607 → Rakor ISV IUP Kaltara 2026 → ISV IUP Kaltara 2026 → ISV IUP Kaltara. Older sources only fill indicator/year/type combinations that are not yet filled; the source provenance is stored.

src/etl/common.py: empty cells, non-numeric markers, bool, and NaN become None. Normalization removes spaces/NBSP and non-digit characters; if a dot and a comma appear together, the rightmost separator is treated as the decimal; several separators of the same kind are merged with the last segment as the decimal. A result that cannot be parsed stays None, not zero. The audit separates success/failure/empty; workbook formulas are read data_only so the Excel cache must be valid.

The join key of the master workbooks Basis Data Indikator and Data Target-Realisasi is (Kategori,Kode Indikator), not ID Indikator: the IUP numbering differs. The classification of sasaran_visi/misi_agenda/arah_ie/indikator_induk is derived by src/etl/transform/klasifikasi.py from columns C/D and E/F, not by duplicating logic in callers. Unit/periodicity use atribut_indikator.yaml; only empty columns are completed so that admin corrections persist.

## Metadata and manual checks

src/etl/metadata_pdf.py searches for the Book 1 cards, pairs names with a minimum score of 85 and a one-to-one assignment. A low score is not forced; the BPS Kaltara fallback comes from reference notes/links. The extraction formula is stored as rumus_mentah with perlu_verifikasi_manual=TRUE; a broken formula is not treated as an official formula. The derived LaTeX formulas are available in data/processed/rumus_latex_buku1.json and installed idempotently by scripts.perbarui_rumus_latex. Manual checks/source pages are still kept. PIC names are only in a private table and do not go into the public export.

## Source zone commands

All report output is directed explicitly to tmp/etl/, which Git ignores, because the CLI default still produces the historical docs/01,02,03. These examples are not an app DB migration procedure:

```sh
mkdir -p tmp/etl
python -m src.etl.audit data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --output tmp/etl/audit.md
python -m src.etl.pipeline data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --db tmp/etl/staging.db --report tmp/etl/pipeline.md
python -m src.etl.metadata_pdf data/raw/BUKU_1_RPJPN_RPJPD_2025-2045.pdf --db tmp/etl/staging.db --mapping tmp/etl/pemetaan-metadata.csv --report tmp/etl/metadata.md --alignment tmp/etl/penyelarasan.txt
```

The order is audit → staging → metadata. Check number-text anomalies, decimal separators, differing names, merged cells, metadata pairs, and foreign keys. A fallback CSV is always created; Parquet is optional if pyarrow is available. The extraction counts in the archived reports 01–08 are historical, not a rerun result.

## App dataset and quality gate

```sh
python -m scripts.kelola_database transformasi data/raw/basis_data_indikator_isv_iup_kaltara.json tmp/etl/sebatik-database.json
python -m scripts.kelola_database excel data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx tmp/etl/sebatik-database.json
python -m scripts.kelola_database validasi tmp/etl/sebatik-database.json
```

Choose the JSON transform or excel according to the source; the two are alternatives. Validation rejects a wrong version, a master that is not 86 unique three-digit IDs, empty names, metadata/fact references outside the master, a mismatched manifest, and a changed SHA-256 checksum. Facts may be partial or even empty; do not add a minimum fact count limit. The transform consolidates values by key, and DB constraints keep annual/periodic uniqueness. dibuat_pada may change, checksum_data stays if the data content is the same.

The manager checks the source; the developer prepares the transform/tests; the reviewer checks the change, manifest/checksum; the production operator does the backup/load. A developer does not load production from a work computer, and an operator does not change the dataset after the checksum is approved.

## Preview and approval

An admin uploads .xlsx → an archive with a unique name/checksum → a validated dataset → a diff of new/missing indicators, changed values, and protected values → a decision. The preview does not change the production DB. An identical value is not a change; the loader skips identical writes and counts the rows that were actually loaded. A fact with a usulan_id is not overwritten, even when the value is the same, so the source/provenance is not lost.

Approval applies the dimensions/metadata/facts in one transaction, recording the snapshot/audit/status. A failure rolls back the whole transaction; a rejection stores the reason and does not change the public numbers. An operator's proposal is not shown before DISETUJUI; a regency/city bulk proposal uses one archive/one decision and a re-parse, separate from the admin master upload.

CLI loading uses SEBATIK_DATABASE_URL or an explicit --database-url. Run it only after the operator's backup and validation; the load command, distribution to the container, health/indikator/beranda, and restore are in [operations](operations.md). The [schema](database.md) and the [analysis rules](aturan-analisis.md) protect regions, periods, achievement, and interpretation.
