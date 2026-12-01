# SEBATIK: From manual searches to a single monitoring screen

## Problem

Data for 86 ISV–IUP indicators spans five sheets with multi-level headers, numbers stored as text, inconsistent names and many gaps. Questions such as which indicators lack data previously required manual Excel inspection and filtering.

## What was built

SEBATIK consolidates the sources into a searchable database and presents availability, achievement, metadata, trends, targets and team workload. It provides Excel upload with preview, value proposals and verification, an audit log, role-based authentication and data downloads.

## Process change

Previously, users opened multiple sheets, interpreted their structure and filtered each year. The dashboard now provides availability filters and lists of indicators needing attention. Time savings have not been measured; establish a baseline and measure actual use during an operational pilot.

## Historical initial extraction

- 86 indicators: 10 ISV and 76 IUP.
- 666 unique value facts in the initial ETL.
- 42 indicators without actual values in the initial source.
- 64 metadata entries matched automatically against Buku 1; the remainder needed fallback or review.

## Sustainability

Appoint a data administrator, province verifier for area 65 and operators per area. Set an update schedule, verify `arah_baik` and proxies, back up the database and evidence/archive files, test restoration and evaluate SSO before expansion. The initial extraction figures are historical and are not a fresh production check.
