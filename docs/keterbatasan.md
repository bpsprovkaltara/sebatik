# SEBATIK limitations

- Current data focuses on North Kalimantan province; complete district/city series are not available.
- Some indicators use proxies, which the dashboard does not equate to the original indicators.
- Seed fixtures do not set `arah_baik`; legacy heuristics are unverified. Administrators verify `NAIK`/`TURUN` before ratio achievements can be computed. The number of unset directions depends on the database.
- Ratio status requires verified direction, actual and target values for the same year and area, and a nonzero divisor. Missing values are not zero; baseline-to-target progress is a separate measure.
- Required run-rate is a simple linear extrapolation, not an official projection.
- Correlation does not establish causation and is hidden for fewer than four paired years.
- Monitoring history starts when snapshots are recorded; earlier history is not fabricated.
- The PDF formula parser preserves potentially damaged extracted text and flags it for manual review.
- Local authentication suits a simple internal server and does not replace organizational SSO.
