# SEBATIK ETL and data updates

## Data boundaries

Office sources in `data/raw/` and private results in `data/processed/` are excluded from Git. The application uses 86 three-digit master IDs and `sebatik.database/v1` datasets. Legacy `src.etl.pipeline` rebuilds a two-digit-ID SQLite staging file and overwrites its target: never point `--db` at the application database. PDF is a source-zone input, not a production loader input.

Controlled CLI release for bootstrap/cutover and routine admin `.xlsx` upload share `validasi_dataset`. The UI does not accept JSON; the CLI accepts classified JSON or Excel and creates a dataset. Review manifests, checksums and contract changes through access-controlled internal channels rather than committing transformed data.

## Provenance and parsers

`src/etl/config/workbook.yaml` defines one-based rows, columns and years; `kolom_akhir` is inclusive. Legacy precedence is Rakor ISV IUP Kaltara 202607, Rakor ISV IUP Kaltara 2026, ISV IUP Kaltara 2026, then ISV IUP Kaltara. Older sources fill only missing indicator/year/type combinations; source provenance is retained.

`src/etl/common.py` converts blank, nonnumeric markers, booleans and NaN to None. It strips whitespace/NBSP and nonnumeric characters; when both decimal separators occur, the rightmost is decimal, and repeated separators use the final segment as decimals. Unparseable values remain None, not zero. Audit separates valid, invalid and empty values; workbook formulas use `data_only` so Excel caches must be valid.

Join the master and target/actual sheets on `(Kategori, Kode Indikator)`, not indicator ID: IUP numbering differs. `src/etl/transform/klasifikasi.py` derives classification from columns C/D and E/F. `atribut_indikator.yaml` fills only missing units/frequency so admin corrections survive.

## Metadata and manual review

`src/etl/metadata_pdf.py` matches Buku 1 cards by name with a minimum score of 85 and one-to-one assignment. Low scores are not forced; BPS Kaltara fallback comes from reference notes/links. Extracted formulas are saved as `rumus_mentah` with `perlu_verifikasi_manual=TRUE`; damaged extraction is not an official formula. Derived LaTeX in `data/processed/rumus_latex_buku1.json` is applied idempotently by `scripts.perbarui_rumus_latex`. Keep manual review and source pages. PIC names are private and absent from public exports.

## Source-zone commands

Write reports explicitly under Git-ignored `tmp/etl/`; CLI defaults still target historical `docs/01`, `02` and `03`. This is not an application database migration:

```sh
mkdir -p tmp/etl
python -m src.etl.audit data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --output tmp/etl/audit.md
python -m src.etl.pipeline data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --db tmp/etl/staging.db --report tmp/etl/pipeline.md
python -m src.etl.metadata_pdf data/raw/BUKU_1_RPJPN_RPJPD_2025-2045.pdf --db tmp/etl/staging.db --mapping tmp/etl/pemetaan-metadata.csv --report tmp/etl/metadata.md --alignment tmp/etl/penyelarasan.txt
```

Run audit → staging → metadata. Inspect numeric-text anomalies, separators, names, merged cells, metadata matches and foreign keys. A backup CSV is always created; Parquet is optional when pyarrow is installed. Counts in archived reports 01–08 are historical, not a new run.

## Application dataset and quality gate

```sh
python -m scripts.kelola_database transformasi data/raw/basis_data_indikator_isv_iup_kaltara.json tmp/etl/sebatik-database.json
python -m scripts.kelola_database excel data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx tmp/etl/sebatik-database.json
python -m scripts.kelola_database validasi tmp/etl/sebatik-database.json
```

JSON transformation and Excel conversion are alternative sources. Validation rejects wrong versions, a master other than 86 unique three-digit IDs, blank names, metadata/facts outside the master, mismatched manifest or changed SHA-256 checksum. Facts may be partial or empty; do not impose a minimum count. Transformation consolidates values by key and DB constraints enforce annual/periodic uniqueness. `dibuat_pada` can change while `checksum_data` stays stable for identical data.

The data steward checks sources, developers prepare transformations/tests, reviewers check changes and manifest/checksum, and production operators handle backup/loading. Developers do not load production from workstations; operators do not alter datasets after checksum approval.

## Preview and approval

Admin upload archives and checksums `.xlsx`, validates the dataset and presents a diff of new/missing indicators, changed values and protected values. Preview does not change production data. Identical values are skipped and loaded counts represent actual writes. Facts with `usulan_id` are never overwritten, even with identical values, preserving provenance.

Approval applies dimensions, metadata and facts in one transaction and records snapshot/audit/status. Failures roll back; rejection records a reason and changes no public values. Operator proposals stay private until approved; district/city bulk proposals use one archive and decision with reparse, separate from admin master upload.

CLI loading uses explicit `SEBATIK_DATABASE_URL` or `--database-url`, only after operator backup and validation. See [operations](operations.md) for load, deployment, health checks and restore; [database](database.md) and [analysis rules](aturan-analisis.md) define area, period and interpretation.
