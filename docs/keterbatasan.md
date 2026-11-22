# SEBATIK Limitations

- The data currently focuses on the Provinsi Kalimantan Utara level; a complete regency/city series is not available yet.
- Some indicators use a proxy. The dashboard does not treat a proxy as the same as the real indicator.
- The seed fixture does not set `arah_baik` (good direction); the legacy heuristic is always unverified. An admin verifies NAIK/TURUN through the API before a ratio achievement can be computed. The number of empty directions depends on the actual DB.
- The ratio achievement status is only computed if a verified direction, and a realization and target of the same year/region are available, and the divisor is not zero. Emptiness is not turned into zero; the baseline-target progress in the tracker is a separate measure.
- The required run-rate uses simple linear extrapolation, not an official projection.
- A correlation does not prove cause and effect and is hidden when the year pairs are fewer than four.
- The availability monitoring history only exists since snapshots started being recorded; the system does not invent past history.
- The PDF formula parser keeps extracted text that may be broken and marks it for manual verification.
- Local authentication suits a simple internal server, not a replacement for the organization's SSO.
