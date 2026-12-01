# Indicator analysis rules

## Achievement and missing values

The source is `backend/app/services/capaian.py` and the value repository. Ratio achievement uses the latest observed actual, a target for the same year and area, and verified `arah_baik`. Missing inputs produce a NULL percentage and `BELUM_ADA_DATA`, not 0%.

- `NAIK`: actual / target × 100; a zero target is undefined.
- `TURUN`: target / actual × 100; a zero actual is undefined.
- `TERCAPAI` is at least 100%; `MENDEKATI` is at least 90% and below 100%; otherwise `PERLU_PERHATIAN`. Status uses the unrounded value; percentages show two decimals.

`backend/app/data/indikator_seed.json` does not set direction. The legacy heuristic in `src/etl/arah_baik.py` sets `arah_baik_terverifikasi=0`. Check unset directions in the current database rather than relying on historical migration counts.

## Progress, periods and provenance

Tracker progress is separate from ratio achievement: (current − baseline) / (target − baseline) × 100, clamped to 0–100. If baseline equals target it is 100 only when current also equals them; otherwise NULL. A detail view may infer direction from baseline and target; that is not the verified direction used in achievement lists.

Repositories and services expose the latest approved period annually and derive labels from frequency and release month. Analysis uses observed series, not gap fillers as new observations. Fillers carry `tahun_asal` without writing synthetic facts. Proxies remain marked as such.

## Analytics and interpretation

Sources are `backend/app/services/analitik.py` and `nilai.py`. Yearly differences and ranks account for direction. Target gaps for 2029/2045, historical rates and required rates are arithmetic or linear extrapolation, not official projections or evidence of causation. Required annual rates are unavailable with incomplete inputs or a past horizon.

Multi-series accepts at most four indicators; excess is rejected with 422. Pearson correlation matches years and is hidden for fewer than four pairs or insufficient variation. Its non-causation disclaimer must remain visible in UI and exports.

## Availability and history

Availability differs from the existence of a fact: `ketersediaan_wilayah` records explicit operator claims, including checked-but-unavailable values. `snapshot_ketersediaan` stores daily status from the time recording begins; do not invent earlier history. PIC names must not appear in public serialization or exports. See [data dictionary](kamus-data.md), [ETL](etl.md) and [limitations](keterbatasan.md).
