# SEBATIK Product

<!-- impeccable:product-schema 1 -->

## Platform

web. A responsive interface for desktop/laptop and mobile browsers; not a native app.

## Users

BPS Provinsi Kalimantan Utara and the managers of development indicators. An OPERATOR enters the values/evidence of their assigned region; a provincial VERIFIKATOR assesses proposals; an ADMIN manages access/master/uploads and monitors the audit. A VISITOR (PENGUNJUNG) reads approved data without an account. Role/domain names follow the source, not the term PIC_TIM from old reports.

## Product Purpose

Monitor the availability, metadata, and achievement of the ISV (Vision Target Indicators, Indikator Sasaran Visi) and IUP (Main Development Indicators, Indikator Utama Pembangunan) indicators, so that users can trace the numbers, sources, targets, and data quality. The long name is Sistem Evaluasi dan Basis Analitik Terpadu Indikator Kaltara; the tagline is Beranda Data Kalimantan Utara.

## Operating Context

A master of 86 indicators, the province 65 and five regencies/cities. The data comes from the office's classified workbook/JSON and the metadata of Book 1 RPJPN–RPJPD 2025–2045. Private sources/files are transferred through internal storage; the public does not receive PIC identities.

Operator → proposal with evidence → provincial VERIFIKATOR decision → public value. The admin does the master Excel → preview → approval. An atomic decision keeps the numbers and the audit in line; an approved proposal's value is protected from a master upload. A single-installation SQLite or a shared-deployment PostgreSQL; the deployment domain is recorded in the README.

## Capabilities and Constraints

Home, explorer, achievement, insight, validity, analytics, and export. A ratio achievement needs a verified good direction/a same-year target; empty is not zero. The baseline/target tracker is different from the achievement ratio. Proxies are marked, a non-causal correlation with n < 4 is hidden, a linear rate is not an official projection, and history only goes back to when recording began.

A provincial operator uses a single proposal; the bulk Data Fulfillment is only for regency/city. There is no UI to correct the good direction at the moment, an admin API is available. Accounts use local auth, not SSO; the login limiter is memory per process. The availability of regency/city series depends on the data that has been verified.

## Brand and Voice

The name takes Sebatik Island in Nunukan as the front porch of the country; the kawung motif and the Kaltara/dayak/statistics logos are incumbent assets. The interface language is Indonesian; status and data explanations must be clear, and numbers are not beautified by filling in what is empty. The actual visual system is documented in [DESIGN](DESIGN.md), not redefined here.

Direction commitment (2026-10-19, owner decision): the interface follows the standard of government statistics portals, executed straight. Its quality references are SingStat (singstat.gov.sg) and ONS (ons.gov.uk): data first, prominent search, a topic directory, a clean and airy look. Light theme only. The typical BPS blue is kept; the kawung/wave motifs are no longer the visual language.

## Evidence and Open Decisions

Facts are taken from the README, the service/router flows and roles, the master fixtures, the user guide/limitations, the Brand assets, and the CSS; this record was approved in the documentation standardization plan. SLA, operational/reporting contacts, measurable success metrics: to be filled in by the operator — not yet set.
