# SEBATIK data dictionary

The current application schema and constraints are authoritative in `backend/app/models` and Alembic; see [diagram and indexes](database.md). Legacy staging uses a different schema.

## indikator

One row per indicator, with a three-digit master `id_indikator` PK. It records category/number/name, source code, classification, units, producing organizations/teams, source/frequency, availability/metadata/verification status, data period, latest year, proxy, links and favorable direction. NULL `periodisitas` is unset and read as annual; `bulan_rilis` is an optional list.

## nilai_indikator

ID PK; natural annual key is `(id_indikator,wilayah_kode,tahun,jenis)` when `periode` is NULL; periodic values add period 1–N. Two partial unique indexes enforce both. Area is required, with 65 for province; type is actual or target. Numeric value may be NULL; `nilai_teks` preserves source representation and `sumber` records provenance (response alias `sumber_sheet`).

A populated `usulan_id` indicates a verified proposal and protects the fact from master upload overwrite. Verification status governs publication; `diverifikasi_pada` differs from `diperbarui_pada`, which tracks updates from any route. Period labels are derived; annual display chooses the latest verified release.

## metadata_indikator

Indicator PK/FK; definition, raw and LaTeX formulas, interpretation, source, frequency, page, book name, metadata status and manual-review flag. Extracted formulas are not verified solely by being present.

## wilayah

Code PK, name, level, parent and active state. Province 65; Bulungan 6501, Malinau 6502, Nunukan 6503, Tana Tidung 6504 and Tarakan 6571.

## ketersediaan_wilayah

Indicator + area PK, status, source and update time. An explicit operator claim differs from inference based on numeric facts.

## penugasan_pic

Individual PIC name and assignment type with indicator FK. Private; never exposed in public API or exports.

## snapshot_ketersediaan

Indicator status by snapshot date, with indicator + date PK. History starts when recording begins. Legacy staging writes snapshots during extraction; do not assume every current master approval writes an application snapshot.

## pengguna

ID PK, unique username, name, Argon2 hash, role (ADMIN/OPERATOR/VERIFIKATOR/PENGUNJUNG), team/area, active state, password-change requirement and creation time. Plaintext passwords are not stored and hashes are not public.

## usulan_nilai

Individual value queue: indicator, area, year, type, period, value, source, notes, proposer/verifier, decision, reason and time. Only province VERIFIKATOR decides; one approval updates one fact transactionally.

## bukti_dukung

File name/path/MIME/size/checksum and proposal FK with cascade; content stays in the filesystem. Server enforces object access.

## usulan_massal and usulan_massal_bukti

One district/city data-fulfillment file is one proposal/decision; values remain in the archive for reparse. Bulk evidence has its own FK and file metadata. Province operators use individual proposals.

## log_perubahan and log_aktivitas

Append-only audit of field and old/new value changes, source/reference/notes, and administrative actions. These are not public personal-identity endpoints.

## unggahan_excel

Master upload archive, SHA-256 checksum, status, diff, uploader and approval or rejection details. Approval recomputes the diff against the current DB and records actual loaded/protected counts; see [ETL](etl.md).
