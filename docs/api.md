# SEBATIK API

## Summary

Local base URL http://localhost:8000, prefix /api/v1. JSON follows the named response_model in backend/app/schemas/; download files use stream/file responses. Swagger /api/docs and OpenAPI /api/openapi.json come from main.py. The routes below are derived from the router decorators; the source stays the code and the OpenAPI of the running app.

Indicator list pagination uses data, total, page, page_size. Master IDs are three digits (ISV-001/IUP-001), not the legacy two-digit IDs. The public aliases opd_penanggung_jawab and sumber_sheet are kept on purpose even though the DB columns differ.

## Authentication

POST /auth/login uses an OAuth2 username/password form. Response: {"access_token":"<token>","token_type":"bearer","peran":"OPERATOR","harus_ganti_password":true}; the refresh token is not in the JSON, only an httpOnly cookie. The access token is HS256, default TTL 2 hours; refresh 24 hours, SameSite strict, path /api/v1/auth, secure in production. Send Authorization: Bearer <token>. api/client.js refreshes once on a 401 and then retries; logout goes through keluarSesi.

An inactive account/invalid token is rejected with 401. A mismatched role/an obligation to change the password is rejected with 403; ganti-password is allowed for an internal account that must change it. The password length is 12–128 characters. `POST /auth/ganti-password` must receive a `password_ulang` equal to `password_baru`; a mismatched confirmation is rejected with 422. Login is limited after 5 failures/minute per IP+username, with 429 on the next attempts; the limit is still memory per process.

ADMIN manages accounts/master/uploads and can propose/view data. OPERATOR only proposes for their region and sees their own proposals. Only a VERIFIKATOR of region 65 decides single/bulk proposals; the ban on deciding one's own proposal still applies. The prefix /admin/usulan does not mean ADMIN only. PENGUNJUNG reads public data.

```sh
curl --fail http://localhost:8000/api/v1/health
curl --fail 'http://localhost:8000/api/v1/indikator?page=1&page_size=20'
```

Example list schema: {"data":[],"total":0,"page":1,"page_size":20}; the empty example only shows the shape of the contract, not the contents of the production master.

## Health and observability

GET /api/v1/health returns {"status":"ok"}, used by the Docker healthcheck. This is a check of the service handler, not proof that the whole dataset/backup is healthy. Check /indikator, /beranda, and the application logs for data readiness. The administrative audit GET /admin/log is ADMIN only; do not put tokens/passwords/PIC in public logs.

## Session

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

GET is public (validitas reads an optional profile); PUT /arah-baik is ADMIN only, with the form arah_baik NAIK/TURUN, and it marks verification. Region/year filters must use the router's codes/parameters; do not mix series across regions. The achievement list needs a verified direction, while the detail tracker computes baseline-target progress; [analysis rules](aturan-analisis.md).

## Analytics

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/analitik/selisih/{id_indikator}` | SelisihResponse |
| GET | `/api/v1/analitik/peringkat` | PeringkatResponse |
| GET | `/api/v1/analitik/gap/{id_indikator}` | GapResponse |
| GET | `/api/v1/analitik/multi` | MultiResponse |
| GET | `/api/v1/analitik/korelasi` | KorelasiResponse |

Multi uses a repeated ids parameter, at most four. Correlation uses x/y; n < 4 is hidden, non-causal. Gap on an indicator without realization sends a status/disclaimer with exclude_unset, not adding all NULL fields. [Formulas](aturan-analisis.md).

## Export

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

All routes are ADMIN. The indicator create/update form uses a category/number consistent with the PK; the PK cannot be changed. An empty optional number is parsed as None. An indicator that has values must not be deleted. Accounts are deactivated, not deleted; the response does not contain password_hash. A VERIFIKATOR must have region 65, an OPERATOR must have an assigned region.

## Master upload

| Method | Path | Response schema |
|---|---|---|
| POST | `/api/v1/admin/unggah/{unggahan_id}/setujui` | StatusResponse |
| POST | `/api/v1/admin/unggah/{unggahan_id}/tolak` | StatusResponse |
| GET | `/api/v1/admin/unggah` | RiwayatUnggahanResponse |
| POST | `/api/v1/admin/unggah/pratinjau` | PratinjauResponse |

All ADMIN. Multipart .xlsx file, default maximum 30 MiB, format/signature checked; a dataset error is 422. The preview archives/checksums/diffs and does not load production. Approve re-parses and validates the archive; a conflict is 409, an upload that is not waiting is 404; the decision is atomic. Reject needs a reason. Facts with a usulan_id are protected, including identical values; [ETL](etl.md).

## Single proposal

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/admin/usulan` | DaftarUsulanResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/bukti` | DaftarBuktiResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/nilai-saat-ini` | NilaiSaatIniResponse |
| GET | `/api/v1/admin/usulan/{usulan_id}/bukti/{bukti_id}` | download |
| POST | `/api/v1/admin/usulan/{usulan_id}/verifikasi` | StatusResponse |
| POST | `/api/v1/admin/usulan` | UsulanDibuatResponse |

POST multipart: id_indikator, tahun, jenis realisasi/target, nilai, sumber, optional periode/catatan/wilayah_kode, a list of evidence. ADMIN/OPERATOR may propose; an operator does not choose another region. Evidence is required, default maximum 10 MiB per file; PDF/JPEG/PNG/XLSX formats are verified by the service. Number/year/period are checked according to the periodicity. GET/evidence for ADMIN/OPERATOR/VERIFIKATOR with object access; an operator only their own. GET/nilai-saat-ini is only for the provincial VERIFIKATOR and returns `nilai` and `nilai_teks` from the approved fact on exactly the same indicator, region, year, type, and period; both are NULL if none exists yet. Verification only by a VERIFIKATOR of region 65, with the form status DISETUJUI/DITOLAK and a rejection reason, not on one's own proposal; status/audit/one fact in a single transaction.

## Bulk proposal

| Method | Path | Response schema |
|---|---|---|
| GET | `/api/v1/usulan-massal/template` | download |
| GET | `/api/v1/usulan-massal` | DaftarMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}` | DetailMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}/bukti` | DaftarBuktiMassalResponse |
| GET | `/api/v1/usulan-massal/{massal_id}/bukti/{bukti_id}` | download |
| POST | `/api/v1/usulan-massal/{massal_id}/verifikasi` | StatusResponse |
| POST | `/api/v1/usulan-massal` | MassalDibuatResponse |

The template/POST are only for a regency/city OPERATOR; a province operator is rejected with 422 and uses the single proposal. The Data Fulfillment (Pemenuhan Data) workbook uses its own region sheet and header configuration shared by the template/parser. One archive, one diff, one decision, evidence required. ADMIN/OPERATOR/VERIFIKATOR may view according to the object; only the provincial VERIFIKATOR decides. The content stays in the archive, is re-parsed at decision time and applied atomically, with no fan-out to usulan_nilai.

## References

[Database](database.md), [architecture](architecture.md), [ETL](etl.md), [role scenarios](pengujian/skenario-operasional.md). Contract sources: backend/app/routers/, schemas/, tests/api/test_kontrak.py and test_kontrak_openapi.py. HTTP errors use the FastAPI detail; 404 object does not exist, 422 wrong input/dataset, 409 state conflict, in addition to the 401/403/429 above.
