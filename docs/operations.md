# SEBATIK Operations

## Environment

Development: SQLite, Uvicorn 8000, and Vite 5173; on Windows the frontend build is served by FastAPI. Production Compose uses PostgreSQL 16 and separate volumes. The recorded domain deployment is https://sebatik.kaltarastats.id through Coolify/Cloudflare, repo bpsprovkaltara/sebatik branch main. The actual deploy status/staging/operator contact: to be filled in by the operator — not yet set.

The Compose db port is bound to 127.0.0.1:5434 (POSTGRES_HOST_PORT can change it); the app to 127.0.0.1:8000. For an internal server without a proxy, the app binding must be adjusted explicitly and a firewall must limit the office network; the default configuration cannot be reached directly through a LAN address.

## Environment variables

Settings in backend/app/config.py, examples .env.example/.env.production.example/.env.coolify.example. Do not show .env or credentials in reviews/logs.

| Variable | Purpose |
|---|---|
| SEBATIK_ENVIRONMENT | development or production/produksi; production rejects default/short secrets |
| SEBATIK_DATABASE_URL | SQLite or postgresql+psycopg; postgres/postgresql are normalized; host db inside Compose, localhost:5434 from the host |
| SEBATIK_SECRET_KEY | Random active key of at least 32 characters; create with openssl rand -hex 32 |
| SEBATIK_SECRET_KEYS | Comma-separated list of old keys during rotation |
| SEBATIK_CORS_ORIGINS | Allowed origins, comma-separated; default localhost/127.0.0.1:5173 |
| SEBATIK_ARCHIVE_DIR / SEBATIK_EVIDENCE_DIR | Archive/evidence; default location in data/processed |
| SEBATIK_ACCESS_TOKEN_TTL_HOURS / SEBATIK_REFRESH_TOKEN_TTL_HOURS | Default 2 / 24 |
| SEBATIK_KODE_PROVINSI | Default 65; keep consistent with the region fixture/model |
| SEBATIK_MAX_BUKTI_BYTES / SEBATIK_MAX_UNGGAH_BYTES | Default 10 MiB / 30 MiB |
| POSTGRES_PASSWORD / POSTGRES_HOST_PORT | Compose db/backup; default host port 5434 |
| FORWARDED_ALLOW_IPS | Uvicorn proxy header trust; default loopback |

A PostgreSQL URL password must be URL-encoded (@→%40, :→%3A, %→%25); no literal quotes/newlines in Coolify UI fields. Use a host the container can reach, not localhost if the DB is in another container. FORWARDED_ALLOW_IPS=* only if the whole entry path is limited to a trusted proxy including the Docker network; a localhost binding alone does not prove isolation between containers.

## Build and image

A multi-stage Dockerfile oven/bun:1.3.14-alpine (bun frozen lock/run build) → python:3.12-slim (requirements constraints), carrying backend/src/scripts/frontend/dist and the LaTeX formula master allowlist. Raw sources/DB are not in the image. The volume sebatik_data holds archives/evidence, sebatik_pgdata the DB, sebatik_backup the dumps.

The entrypoint validates the URL without the password, tries Alembic upgrade head up to 10 times with a 3-second delay, seed-indikator, perbarui-kelompok-makro, perbarui_rumus_latex, then exec CMD. The Compose migration also runs upgrade head as its own service before the app. The initial account is still an explicit seed. This differs from a Python import, which does not migrate.

## Deploy procedure

```mermaid
flowchart LR
  R[Review + CI] --> C[Deploy image/Compose]
  C --> M[Alembic head]
  M --> S[Indicator seed / initial account]
  S --> H[Health + API + UI]
  H --> B[Backup before ETL]
  B --> V[Validate checksum]
  V --> L[Load in one transaction]
  L --> A[Verify and record]
```

### Internal server / Compose

Copy .env.production.example to .env and fill in the secrets/DB. After review/merge, the server operator pulls the approved branch, then:

```sh
docker compose build migrasi sebatik
docker compose up -d db
docker compose run --rm migrasi
docker compose up -d sebatik backup
docker compose ps
docker compose run --rm sebatik python -m backend.app.cli seed --tampilkan-sandi
```

The migration must exit 0 before the dataset is loaded. The account passwords are printed once, shared through a safe channel, and must be changed. Stop the services with docker compose down without -v so that the volumes stay.

### Coolify and Cloudflare

1. Cloudflare record sebatik to the origin address or a tunnel, Proxied; SSL/TLS Full (strict), HTTPS/HSTS. Flexible does not suit the secure cookie. A dynamic IP can use cloudflared without opening router ports; point it at the origin proxy configured by the operator.
2. Coolify Docker Compose source of the repo/branch above; services db, migrasi, sebatik, backup. Fill in the production example environment in the UI, do not commit .env.
3. The app service domain is https://sebatik.kaltarastats.id; make sure the origin certificate is valid. The certificate challenge must reach the origin; if using DNS-01, keep the Cloudflare API token as an operator secret.
4. Deploy, the migration exits 0 and the app is healthy; the account seed is explicit. The operator may add an outer login rule (example 10/minute/IP), complementing the app limit of 5 failures/minute/IP+username.

### An existing PostgreSQL

Use docker-compose.coolify.yml and .env.coolify.example. This variant does not provide db/backup; backup is the responsibility of the DB instance. Create a dedicated user/database once on the instance as the operator permits. The host can be a direct server, a container on the same network, or another machine; adjust routing/firewall. CI only proves PostgreSQL 16; other instance versions need their own verification.

### Dataset handover and loading

Distribute the validated JSON through an internal channel; the operator does not change the content after the checksum is approved. From the server project:

```sh
docker compose cp data/processed/sebatik-database.json sebatik:/app/data/processed/sebatik-database.json
docker compose exec sebatik python -m scripts.kelola_database validasi /app/data/processed/sebatik-database.json
docker compose exec backup sh -c 'pg_dump -h db -U sebatik -d sebatik -Fc -f /backup/sebatik-sebelum-etl.dump'
docker compose exec sebatik python -m scripts.kelola_database muat /app/data/processed/sebatik-database.json
```

Record the manifest/checksum/time/decision and the backup before loading. The loader uses a transaction; a failure rolls back all changes. The admin UI accepts .xlsx through preview/approval; [ETL](etl.md). The CLI is not a replacement for operational approval.

## Scheduled tasks

The backup service uses a pg_dump loop every 86400 seconds; the retention of 30 files is only pruned after a successful dump. The dump is written to `dump-sementara.dump` and only named `sebatik-*.dump` after `pg_dump` finishes; a failure deletes the temporary file so that a 0-byte backup does not become the latest dump. This is not a separate cron. An external PostgreSQL instance has no backup schedule in the Compose variant. Replicating dumps off the host is still the operator's task; the offsite policy: to be filled in by the operator — not yet set.

## Health check and monitoring

```sh
curl --fail https://sebatik.kaltarastats.id/api/v1/health
curl --fail https://sebatik.kaltarastats.id/api/v1/indikator
curl --fail https://sebatik.kaltarastats.id/api/v1/beranda
docker compose logs --tail=100 sebatik
docker compose exec backup ls -lt /backup
```

Health returns status ok; check the master total of 86 on the baseline deployment, that the beranda tahun_tersedia is not empty if the dataset has values, no 500s, the UI data after a refresh, and the recorded checksum. The total can differ if an admin adds masters through CRUD; do not treat the health response as proof of completeness. Test upload/evidence using approved test accounts and data; see the [UAT](pengujian/skenario-operasional.md).

## Backup and restore

PostgreSQL: pg_dump custom format in the backup volume. Test pg_restore on a separate test DB regularly, and keep the acceptance evidence. The database backup does not cover the filesystem evidence/archives; also back up the volume sebatik_data so evidence references do not break. Do not treat a local volume as an offsite backup.

SQLite: python scripts/backup_sqlite.py uses the consistent backup API, with optional --source, --destination, --retention (30), --watch/--interval (86400). Make sure the source is right (so it does not wrongly create an empty DB). Keep the old DB before the cutover.

A production restore is done by an operator after stopping the writers and the sebatik service, and the automatic backup so that it does not make a dump while the DB is being replaced:

```sh
docker compose stop sebatik backup
docker compose exec db dropdb -U sebatik sebatik
docker compose exec db createdb -U sebatik sebatik
docker compose run --rm --no-deps backup pg_restore -h db -U sebatik -d sebatik /backup/sebatik-sebelum-etl.dump
docker compose up -d sebatik backup
```

The dropdb step is only for an approved restore with a proven backup. The restore must match the schema/image; afterwards check health/data/logs and evidence/archives. The external DB variant uses the instance runbook, not the db/backup commands above.

## Rollback

Redeploy the old commit/image through Coolify to roll back the application. Do not downgrade the schema automatically without a backup and a compatibility check; Alembic downgrade -1 is available, but revision 0003 may refuse long SDGs data. A failed post-load validation: stop the writers, restore the full backup, verify again, and record the cause before trying again.

The cutover of the old SQLite → PostgreSQL uses scripts/migrasi_ke_skema_target.py --periksa and then --jalankan in a transaction; the source is opened ro. Pointing the app back to SQLite as a rollback is only possible if the new PostgreSQL writes have been reconciled; they are not copied back automatically. [Database](database.md#migration-notes).

## Incident playbook

| Symptom | Check and action |
|---|---|
| The container stops before the server | Entrypoint log: URL/host/secret encoding, DB healthy, Alembic; do not reveal passwords |
| 500 no such column | The URL/schema may be a legacy DB; back up, check the revision, use the right transfer |
| Cookie/session fails on the domain | HTTPS Full strict, origin/proxy, secure/path cookie; check the account is active and the TTL |
| Many login 429s behind one proxy | Make sure proxy headers come only from a trusted source; the limit memory is not shared between instances |
| Preview 422 / approve 409 | Format/signature/manifest/checksum or the archive changed; fix the source and upload again, do not skip validation |
| Empty achievement | Same-year realization/target, verified good direction, value status and region; empty is not zero |
| Evidence missing after a redeploy | Mount sebatik_data/the evidence_dir configuration, restore the filesystem matching the DB metadata |
| A dump is not created | Backup status/log, DB access/volume space; do not delete the last dump before a new backup is proven |

Incident priority, SLA, and escalation contacts: to be filled in by the operator — not yet set.

## Recovery

An idempotent account seed does not reset old passwords. An admin resets a password through POST /api/v1/admin/pengguna/{id}/reset-password and the account must change it next. An inactive account is activated through a PATCH status by an admin, not by editing the DB directly. Losing all admin access needs a controlled operator procedure; a recovery procedure outside the API: to be filled in by the operator — not yet set.

Rotate SEBATIK_SECRET_KEY with the old key in SEBATIK_SECRET_KEYS, then remove it after all old token TTLs pass (default refresh 24 hours). If a TTL is changed, use the actual value. New values are always signed with the active key. [Security](architecture.md#security-model).
