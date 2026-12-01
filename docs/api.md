# SEBATIK API

## Summary

The local base URL is http://localhost:8000 with prefix `/api/v1`. JSON follows named response models in `backend/app/schemas/`; downloads use streaming/file responses. Swagger is at `/api/docs` and OpenAPI at `/api/openapi.json`. Router code and the running OpenAPI document are authoritative.

Indicator lists paginate with `data`, `total`, `page` and `page_size`. Master IDs use three digits (`ISV-001`/`IUP-001`), not legacy two-digit IDs. Public aliases `opd_penanggung_jawab` and `sumber_sheet` are intentionally retained.

## Authentication

`POST /auth/login` uses an OAuth2 username/password form and returns e.g. `{"access_token":"<token>","token_type":"bearer","peran":"OPERATOR","harus_ganti_password":true}`. The refresh token is only in an HTTP-only cookie. HS256 access tokens default to two hours; refresh lasts 24 hours, SameSite strict, path `/api/v1/auth`, secure in production. Send `Authorization: Bearer <token>`. `api/client.js` refreshes once on 401; logout uses `keluarSesi`.

Inactive accounts or invalid tokens return 401; wrong roles or pending password changes return 403. Required password changes remain allowed for internal accounts. Passwords are 12–128 characters; `password_ulang` must match `password_baru` or the endpoint returns 422. After five failures per minute per IP and username, the next login returns 429; limiting is process-local.

ADMIN manages accounts, master data and uploads and may propose/view data. OPERATOR proposes for their own area and views their own proposals. Only a VERIFIKATOR in area 65 decides individual or bulk proposals and may not decide their own. The `/admin/usulan` prefix does not imply ADMIN-only access. PENGUNJUNG reads public data.

```sh
curl --fail http://localhost:8000/api/v1/health
curl --fail 'http://localhost:8000/api/v1/indikator?page=1&page_size=20'
```

`tests/api/test_kontrak.py::test_indikator_paginasi` checks the `data`, `total`, `page` and `page_size` keys and the returned indicator fields; values depend on the seeded dataset.

## Health and observability

A verified request is `curl --fail http://localhost:8000/api/v1/health`; the response is `{"status":"ok"}`, asserted in `tests/api/test_kontrak.py::test_health`. Docker uses this endpoint. It checks the service handler, not dataset or backup health. Check `/indikator`, `/beranda` and logs for data readiness. Administrative audit `GET /admin/log` is ADMIN-only; do not log tokens, passwords or private PIC data publicly.

## Sessions

| Method | Path | Response schema |
|---|---|---|
| POST | `/api/v1/auth/login` | TokenResponse |
| POST | `/api/v1/auth/refresh` | TokenResponse |
| POST | `/api/v1/auth/logout` | StatusResponse |
| GET | `/api/v1/auth/saya` | ProfilResponse |
| POST | `/api/v1/auth/ganti-password` | StatusResponse |

## Public data

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/beranda` | BerandaResponse |
| GET | `/api/v1/capaian` | DaftarCapaianResponse |
| GET | `/api/v1/capaian-explorer` | PilihanCapaianResponse |
| GET | `/api/v1/capaian-explorer/{id_indikator}` | DetailCapaianResponse |
| GET | `/api/v1/indikator-explorer` | ExplorerResponse |
| GET | `/api/v1/indikator-explorer/{id_indikator}` | ExplorerDetailResponse |
| GET | `/api/v1/indikator` | DaftarIndikatorResponse |
| GET | `/api/v1/indikator/{id_indikator}/detail` | DetailIndikatorResponse |
| GET | `/api/v1/beranda-indikator/{id_indikator}/metadata` | MetadataResponse |
| PUT | `/api/v1/arah-baik/{id_indikator}` | ArahBaikResponse |
| GET | `/api/v1/insight` | InsightResponse |
| GET | `/api/v1/validitas` | ValiditasResponse |
| GET | `/api/v1/wilayah` | DaftarWilayah |

GET routes are public (validity optionally reads the profile); `PUT /arah-baik` requires ADMIN and verifies `NAIK`/`TURUN`. Use router area/year filters and do not mix area series. Achievement lists require verified direction; tracker details calculate baseline-to-target progress. See [analysis rules](aturan-analisis.md).

## Analytics

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/analitik/selisih/{id_indikator}` | SelisihResponse |
| GET | `/api/v1/analitik/peringkat` | PeringkatResponse |
| GET | `/api/v1/analitik/gap/{id_indikator}` | GapResponse |
| GET | `/api/v1/analitik/multi` | MultiResponse |
| GET | `/api/v1/analitik/korelasi` | KorelasiResponse |

Multi accepts repeated `ids`, at most four. Correlation uses `x`/`y`, is hidden for n < 4 and is not causal. A gap with no actual values returns status/disclaimer with `exclude_unset`, not every field as NULL. See [formulas](aturan-analisis.md).

## Exports

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/ekspor.csv` | download |
| GET | `/api/v1/ekspor.xlsx` | download |
| GET | `/api/v1/indikator/{id_indikator}/unduh.csv` | download |
| GET | `/api/v1/download/paket.zip` | download |

## Administration

| Method | Path | Response schema |
|---|---|---|
| POST | `/api/v1/admin/pengguna` | PenggunaDibuatResponse |
| GET | `/api/v1/admin/pengguna` | DaftarAkunResponse |
| PATCH | `/api/v1/admin/pengguna/{pengguna_id}/status` | StatusResponse |
| POST | `/api/v1/admin/pengguna/{pengguna_id}/reset-password` | StatusResponse |
| GET | `/api/v1/admin/log` | LogResponse |
| GET | `/api/v1/admin/indikator` | DaftarIndikatorAdminResponse |
| GET | `/api/v1/admin/indikator-opsi` | OpsiFormIndikatorResponse |
| GET | `/api/v1/admin/indikator/{id_indikator}` | IndikatorAdminDetailResponse |
| POST | `/api/v1/admin/indikator` | IndikatorDibuatResponse |
| PUT | `/api/v1/admin/indikator/{id_indikator}` | StatusResponse |
| DELETE | `/api/v1/admin/indikator/{id_indikator}` | StatusResponse |

All routes require ADMIN. Indicator create/update requires category/number consistent with the immutable primary key; empty optional numbers parse as None. Indicators with values cannot be deleted. Accounts are deactivated, not deleted, and responses exclude `password_hash`. VERIFIKATOR requires area 65; OPERATOR requires an assigned area.

## Master upload

| Method | Path | Response schema |
|---|---|---|
| POST | `/api/v1/admin/unggah/{unggahan_id}/setujui` | StatusResponse |
| POST | `/api/v1/admin/unggah/{unggahan_id}/tolak` | StatusResponse |
| GET | `/api/v1/admin/unggah` | RiwayatUnggahanResponse |
| POST | `/api/v1/admin/unggah/pratinjau` | PratinjauResponse |

All require ADMIN. Multipart `.xlsx` defaults to a 30 MiB maximum with format/signature validation; dataset errors return 422. Preview archives, checksums and diffs without loading production. Approval reparses and validates the archive atomically; conflict returns 409 and a non-pending upload 404. Rejection requires a reason. Facts with `usulan_id` are protected, including identical values; see [ETL](etl.md).

## Individual proposals

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/admin/usulan` | DaftarUsulanResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/bukti` | DaftarBuktiResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/nilai-saat-ini` | NilaiSaatIniResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/bukti/{bukti_id}` | download |
| POST | `/api/v1/admin/usulan/{usulan_id}/verifikasi` | StatusResponse |
| POST | `/api/v1/admin/usulan` | UsulanDibuatResponse |

Multipart POST takes `id_indikator`, year, actual/target type, value, source, optional period/notes/area and evidence files. ADMIN and OPERATOR can propose; operators cannot choose another area. Evidence is required, defaults to 10 MiB per file and is validated as PDF/JPEG/PNG/XLSX. Numbers, year and period are checked against frequency. ADMIN/OPERATOR/VERIFIKATOR read according to object access; operators see only their own. Province verifiers alone read current approved matching facts (`nilai` and `nilai_teks`, both NULL if absent) and decide with `DISETUJUI`/`DITOLAK` and a rejection reason, never their own proposal. Status, audit and one approved fact are transactional.

## Bulk proposals

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/usulan-massal/template` | download |
| GET | `/api/v1/usulan-massal` | DaftarMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}` | DetailMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}/bukti` | DaftarBuktiMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}/bukti/{bukti_id}` | download |
| POST | `/api/v1/usulan-massal/{massal_id}/verifikasi` | StatusResponse |
| POST | `/api/v1/usulan-massal` | MassalDibuatResponse |

Template and POST are limited to district/city OPERATORs; province operators get 422 and use individual proposals. The workbook uses the assigned area sheet and template/parser headers. Each archive has one diff and decision, with mandatory evidence. ADMIN/OPERATOR/VERIFIKATOR read according to object access; only province VERIFIKATOR decides. Archived content is reparsed and applied atomically, without fan-out to individual proposals.

## References

[Database](database.md), [architecture](architecture.md), [ETL](etl.md), [role scenarios](pengujian/skenario-operasional.md). Contract sources are `backend/app/routers/`, `schemas/`, `tests/api/test_kontrak.py` and `test_kontrak_openapi.py`. FastAPI error details use 404 for missing objects, 422 for invalid input/datasets and 409 for state conflicts, in addition to 401/403/429 above.
