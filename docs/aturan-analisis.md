# Indicator analysis rules

## Achievement and emptiness

Source: backend/app/services/capaian.py and the value repository. The ratio achievement uses the latest observed realization and the target of the same year/region, plus a verified arah_baik (good direction). A lack of either gives a NULL percentage and BELUM_ADA_DATA, not 0%.

- NAIK (up): realization / target × 100; a zero target makes the result undefined.
- TURUN (down): target / realization × 100; a zero realization makes the result undefined.
- TERCAPAI (achieved) ≥100%; MENDEKATI (approaching) ≥90% and <100%; anything else is PERLU_PERHATIAN (needs attention). The status uses the result before rounding; the percentage has two decimals.

The fixture backend/app/data/indikator_seed.json does not set the good direction. The legacy heuristic src/etl/arah_baik.py sets arah_baik_terverifikasi=0. The old claim that all heuristic directions are active no longer applies. The number of empty directions is checked on the actual DB, not a number from an old migration session.

## Progress, periods, and provenance

The tracker progress is separate from the ratio achievement: (now − baseline) / (target − baseline) × 100, clamped to 0–100. A baseline equal to the target gives 100 only if now is also equal; otherwise NULL. The detail may decide the direction from the target relative to the baseline; do not equate that direction with the achievement list's arah_baik_terverifikasi.

The latest approved period becomes the annual view through the repository/service; the label is computed from the periodicity/release month. Observed series are used for analysis so that gap fillers are not counted as new observations. A filler carries tahun_asal (source year) without writing a synthetic fact to the DB. A proxy stays marked and is not treated as the same as the real indicator.

## Analytics and interpretation limits

Source backend/app/services/analitik.py and nilai.py. The annual difference/ranking considers NAIK/TURUN. The 2029/2045 target gap, the historical rate, and the required rate are arithmetic/linear extrapolation, not an official projection or causal proof. The per-year requirement is not available if the horizon has passed/the input is incomplete.

Multi-series is at most four indicators (more is rejected with 422). Pearson matches years, is hidden if n < 4 or the variation is inadequate, and always carries the warning that correlation is not cause and effect. The mandatory disclaimer must stay visible in the UI/export.

## Availability and history

Availability and the existence of a fact are different: ketersediaan_wilayah holds an explicit operator claim, including already checked but not available. snapshot_ketersediaan stores the status per date since it was created; do not invent earlier history. The PIC must not enter public serialization/export. [Data dictionary](kamus-data.md), [ETL](etl.md), [limitations](keterbatasan.md).
