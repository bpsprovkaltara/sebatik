# SEBATIK operations

## Environment

Development uses SQLite, Uvicorn on 8000 and Vite on 5173; the Windows frontend build is served by FastAPI. Production Compose uses PostgreSQL 16 and separate volumes. The recorded domain deployment is https://sebatik.kaltarastats.id via Coolify/Cloudflare, from `bpsprovkaltara/sebatik` main. Actual deployment, staging and operator contacts are operator-maintained — not set here.

Compose binds DB to `127.0.0.1:5434` by default (`POSTGRES_HOST_PORT` can change it) and app to `127.0.0.1:8000`. A direct internal server requires an explicit app binding change and office-network firewall restrictions; default binding does not expose LAN access.

## Environment variables

Settings are in `backend/app/config.py`; examples are `.env.example`, `.env.production.example` and `.env.coolify.example`. Never print credentials in reviews or logs.

| Variable | Purpose |
|---|---|
| `SEBATIK_ENVIRONMENT` | Development or production/produksi; production rejects default/short secrets |
| `SEBATIK_DATABASE_URL` | SQLite or PostgreSQL/psycopg; use `db` in Compose or localhost:5434 from host |
| `SEBATIK_SECRET_KEY` | Active random secret at least 32 characters; generate with `openssl rand -hex 32` |
| `SEBATIK_SECRET_KEYS` | Comma-separated old keys during rotation |
| `SEBATIK_CORS_ORIGINS` | Allowed comma-separated origins; defaults to local Vite origins |
| `SEBATIK_ARCHIVE_DIR`, `SEBATIK_EVIDENCE_DIR` | Archive/evidence paths, normally under `data/processed` |
| `SEBATIK_ACCESS_TOKEN_TTL_HOURS`, `SEBATIK_REFRESH_TOKEN_TTL_HOURS` | Defaults 2 and 24 |
| `SEBATIK_KODE_PROVINSI` | Province code, default 65 |
| `SEBATIK_MAX_BUKTI_BYTES`, `SEBATIK_MAX_UNGGAH_BYTES` | Defaults 10 MiB and 30 MiB |
| `POSTGRES_PASSWORD`, `POSTGRES_HOST_PORT` | Compose DB/backup; host port defaults to 5434 |
| `FORWARDED_ALLOW_IPS` | Uvicorn trusted proxy headers; default loopback |

URL-encode PostgreSQL password characters such as `@`, `:` and `%`; do not include literal quotes or newlines in Coolify fields. Use a host reachable from the container. Set `FORWARDED_ALLOW_IPS=*` only when every inbound path, including Docker networking, is restricted to trusted proxies; localhost binding alone does not prove inter-container isolation.

## Build and image

The multi-stage Dockerfile builds the frontend with `oven/bun:1.3.14-alpine`, then uses `python:3.12-slim` with backend, ETL, scripts, built frontend and the allowlisted LaTeX master. Raw sources and databases are excluded. Volumes `sebatik_data`, `sebatik_pgdata` and `sebatik_backup` hold evidence/archives, database and dumps respectively.

The entrypoint validates the URL without printing passwords, retries Alembic upgrade ten times at three-second intervals, seeds indicators, updates macro groups and LaTeX, then executes the command. Compose also has a migration service. Initial accounts require explicit seeding; Python import does not migrate.

## Deploy procedure

```mermaid
flowchart LR
  R[Review + CI] --> C[Deploy image/Compose]
  C --> M[Alembic head]
  M --> S[Seed indikator / akun awal]
  S --> H[Health + API + UI]
  H --> B[Backup sebelum ETL]
  B --> V[Validasi checksum]
  V --> L[Muat satu transaksi]
  L --> A[Verifikasi dan catat]
```

### Internal server / Compose

Copy `.env.production.example` to `.env` and set secrets and the DB target. After review and merge, the server operator checks out the approved branch:

```sh
docker compose build migrasi sebatik
docker compose up -d db
docker compose run --rm migrasi
docker compose up -d sebatik backup
docker compose ps
docker compose run --rm sebatik python -m backend.app.cli seed --tampilkan-sandi
```

Migration must succeed before loading data. Share the one-time password through a secure channel; it must be changed. Use `docker compose down` without `-v` to preserve volumes.

### Coolify and Cloudflare

1. Point the proxied Cloudflare record to the origin or operator-configured tunnel. Use SSL/TLS Full (strict), HTTPS/HSTS; Flexible is incompatible with secure cookies. A dynamic IP may use cloudflared.
2. Configure Coolify from the approved Compose repo/branch, including db, migrasi, sebatik and backup services; enter production secrets in the UI.
3. Configure the application domain and valid origin certificate. Ensure certificate challenges reach origin; store any DNS-01 token as an operator secret.
4. Deploy, verify successful migrations and health, and seed accounts explicitly. An operator may add external login rate limits in addition to application throttling.

### Existing PostgreSQL

Use `docker-compose.coolify.yml` and `.env.coolify.example`. This variant provides neither DB nor backup service; the DB operator owns backups. Provision a dedicated user/database with appropriate permission and configure routing/firewall. CI verifies PostgreSQL 16; verify other versions separately.

### Dataset delivery and loading

Send validated JSON through an internal channel and do not alter it after checksum approval. From the server project:

```sh
docker compose cp data/processed/sebatik-database.json sebatik:/app/data/processed/sebatik-database.json
docker compose exec sebatik python -m scripts.kelola_database validasi /app/data/processed/sebatik-database.json
docker compose exec backup sh -c 'pg_dump -h db -U sebatik -d sebatik -Fc -f /backup/sebatik-sebelum-etl.dump'
docker compose exec sebatik python -m scripts.kelola_database muat /app/data/processed/sebatik-database.json
```

Record manifest, checksum, time, approval and backup before loading. The loader is transactional and rolls back on failure. Admin UI accepts `.xlsx` through preview/approval; see [ETL](etl.md). CLI loading does not replace operational approval.

## Scheduled tasks

The backup service runs `pg_dump` every 86400 seconds, retains 30 files only after success, writes a temporary dump and renames it after completion. Failure removes the temporary file so a zero-byte dump is not mistaken for the latest backup. External PostgreSQL has no backup schedule in this Compose variant. Off-host replication, schedule and retention are operator-maintained — not set here.

## Health check and monitoring

```sh
curl --fail https://sebatik.kaltarastats.id/api/v1/health
curl --fail https://sebatik.kaltarastats.id/api/v1/indikator
curl --fail https://sebatik.kaltarastats.id/api/v1/beranda
docker compose logs --tail=100 sebatik
docker compose exec backup ls -lt /backup
```

Health returns status `ok`. Check baseline master count 86, nonempty `tahun_tersedia` when data exists, no 500 errors, UI data after refresh and recorded checksum. Admin CRUD can legitimately change the master count; health alone does not prove completeness. Use approved test accounts/data for upload and evidence checks; see [UAT](pengujian/skenario-operasional.md).

## Backup and restore

PostgreSQL custom-format dumps live in the backup volume. Periodically test `pg_restore` into an isolated test DB and retain evidence. Database backups exclude evidence and archive files; also back up `sebatik_data`. A local volume is not an offsite backup.

For SQLite, `python scripts/backup_sqlite.py` uses the consistent backup API with `--source`, `--destination`, `--retention` (30), and optional `--watch`/`--interval` (86400). Confirm the source and preserve the old DB before cutover.

Only an authorized operator performs production restoration after stopping writers, application and automatic backups:

```sh
docker compose stop sebatik backup
docker compose exec db dropdb -U sebatik sebatik
docker compose exec db createdb -U sebatik sebatik
docker compose run --rm --no-deps backup pg_restore -h db -U sebatik -d sebatik /backup/sebatik-sebelum-etl.dump
docker compose up -d sebatik backup
```

The `dropdb` step is destructive and requires approved restoration and a verified backup. Restore must match schema/image; then verify health, data, logs and files. External DB deployments follow the DB instance runbook instead.

## Rollback

Redeploy the previous image/commit through Coolify. Do not automatically downgrade schema without a backup and compatibility review; Alembic downgrade is available, but revision 0003 may reject long SDG data. If post-load validation fails, stop writers, restore a complete backup, verify and record the cause before retrying.

SQLite-to-PostgreSQL cutover uses `scripts/migrasi_ke_skema_target.py --periksa` then `--jalankan` transactionally with a read-only source. Roll back to old SQLite only after reconciling later PostgreSQL writes; they are not copied back automatically. See [database](database.md#migration-notes).

## Incident playbook

| Symptom | Investigation |
|---|---|
| App exits before startup | Check entrypoint logs, URL/host/secret encoding, DB health and Alembic without exposing passwords |
| 500 missing column | Check DB URL and revision; back up and use the correct legacy transfer |
| Cookie/session failure | Check strict HTTPS, origin/proxy, secure/path cookie, account and TTL |
| Excessive login 429 behind proxy | Verify trusted forwarded headers; rate limit memory is per process |
| Preview 422 / approval 409 | Check format, signature, manifest, checksum and archive; fix and reupload rather than bypass validation |
| Missing achievement | Check matching actual/target year and area, verified direction and status; missing is not zero |
| Evidence missing after redeploy | Check data volume/evidence path and restore files matching DB metadata |
| Backup missing | Check backup logs, DB access and disk; preserve the last verified dump |

Incident priority, SLA and escalation contacts are operator-maintained — not set here.

## Recovery

Idempotent account seeding does not reset existing passwords. An admin resets through `POST /api/v1/admin/pengguna/{id}/reset-password`; the user must change it. Reactivate accounts through the admin PATCH status endpoint, not direct DB editing. Recovery from loss of all admin access requires an operator procedure, not set here.

Rotate `SEBATIK_SECRET_KEY` with prior keys in `SEBATIK_SECRET_KEYS`, then remove old keys after the actual longest token TTL (default refresh 24 hours). New tokens use the active key. See [security](architecture.md#security-model).
