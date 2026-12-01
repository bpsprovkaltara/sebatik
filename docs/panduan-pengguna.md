# SEBATIK user guide

## 1. Monitor availability

Open **Beranda** and **Indikator** to inspect availability, area coverage, metadata and proxies. Select an area, year and available filters. The screenshots illustrate an earlier version; the current application determines navigation labels.

![Availability page](images/01-ketersediaan.png)

## 2. View achievement

Open **Capaian** and select an indicator, area and year. Details show actuals, baseline, 2029/2045 targets, progress and metadata, with tables and downloads. Ratio achievement and tracker progress are different measures.

![Achievement page](images/02-capaian.png)

`BELUM_ADA_DATA` can mean comparable actual/target values are missing or an administrator has not verified `NAIK`/`TURUN`. It is not converted to zero. Direction correction is available through the admin API, not yet through a UI panel.

## 3. Use analytics

Open **Dasbor Analitik** and select indicators to see year-on-year differences and target gaps. Correlation requires at least four paired years. Required run-rate is a simple linear extrapolation, not an official projection.

![Analytics page](images/03-analitik.png)

## 4. Sign in by role

Open **Masuk** and use an ADMIN, OPERATOR or VERIFIKATOR account. Change the initial password before working. Role links return to the workspace; **Keluar** clears the session and cookie.

![Admin login](images/04-admin.png)

## 5. Update one value

1. An OPERATOR selects an indicator for their assigned area; an ADMIN may propose for a selected area.
2. Enter year, actual or target, period when requested, value, source and notes; upload the required evidence.
3. Submit. The value is `MENUNGGU_VERIFIKASI` and is not public.
4. A province-area 65 VERIFIKATOR reviews evidence and chooses `DISETUJUI` or `DITOLAK` with a reason; they cannot decide their own proposal. ADMIN monitors the queue but does not decide.
5. Approved values become public facts and are recorded in the audit log.

## 6. Upload a new Excel file

The admin-only **Unggah Excel indikator** panel accepts `.xlsx` files with the **Basis Data Indikator** sheet (exactly 86 indicator rows) and **Data Target-Realisasi** sheet. Values may be partial. Convert older `.xls` files first.

1. Choose the file and select **Pratinjau**. It is archived and compared with the database; nothing is changed yet.
2. Review new indicators, indicators missing from the file, changed values and protected values.
3. Select **Setujui & muat** only after validating the preview. The dataset loads in one transaction and an audit record is written.

A value approved through an operator/verifier proposal is protected from spreadsheet overwrite. A conflicting row shows its originating proposal badge. Submit a new proposal to change it.

### District/city data fulfillment

District/city operators can download a template and upload a **Pemenuhan Data** workbook with evidence. One file is one proposal and one decision; provincial operators use individual proposals. Review status and history, and submit a new correction if rejected. Unapproved values are not public.

## 7. Download data

**Unduh paket data** downloads a ZIP with the dataset as CSV and the metadata catalogue as XLSX and PDF. The detail page can download one indicator.
