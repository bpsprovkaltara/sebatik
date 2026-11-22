# AGENTS.md — SEBATIK

A guide for any agent and developer.

## Project identity

A dashboard that monitors the availability/achievement of ISV–IUP indicator data for BPS Provinsi Kalimantan Utara. Backend FastAPI/SQLAlchemy/Alembic, frontend React/Vite/Tailwind/Recharts JavaScript, data-driven workbook/PDF ETL.

## Stack

Stack and versions: [architecture](docs/architecture.md).

## Commands

From the root except the frontend:

```sh
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini downgrade -1
python -m backend.app.cli seed --tampilkan-sandi
python -m backend.app.cli seed-dev
python -m backend.app.cli seed-indikator
python -m backend.app.cli periksa
python -m backend.app.cli perbarui-klasifikasi
python -m backend.app.cli perbarui-periode-satuan
python -m backend.app.cli perbarui-kelompok-makro
python -m scripts.perbarui_rumus_latex
python scripts/migrasi_ke_skema_target.py --periksa
python scripts/migrasi_ke_skema_target.py --jalankan
python -m pytest
python -m pytest --cov=backend/app --cov=src --cov-fail-under=80
ruff check .
ruff format --check .
mypy backend src
cd frontend
bun dev
bun run lint
bun run test
bun run build
bun run format:check
```

Windows installation: .\pasang-sebatik.ps1 then .\jalankan-sebatik.ps1. The macOS bash launcher run-dev-mac.sh needs a ready environment. Migration/downgrade/seed/transfer/ETL are not read-only checks: run them only within the permitted scope.

The ETL source must point its output locally and must not write the docs/01–03 reports:

```sh
mkdir -p tmp/etl
python -m src.etl.audit data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --output tmp/etl/audit.md
python -m src.etl.pipeline data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --db tmp/etl/staging.db --report tmp/etl/pipeline.md
python -m src.etl.metadata_pdf data/raw/BUKU_1_RPJPN_RPJPD_2025-2045.pdf --db tmp/etl/staging.db --mapping tmp/etl/pemetaan.csv --report tmp/etl/metadata.md --alignment tmp/etl/penyelarasan.txt
```

The legacy pipeline rebuilds staging; do not use the application DB as its target. The master dataset goes through scripts.kelola_database, [ETL](docs/etl.md). OpenAPI at /api/docs and /api/openapi.json.

## Source of truth

The working tree including WIP → manifest/lock, models/migrations/routers/services/config/CI → contract tests → durable docs. Do not treat archived plans/reports as current behavior or the requirements versions as the resolved result. .env.example gives the variable names; the contents of the private .env are not read/output. Office data is not a public fixture.

## Structure / Layers

Layers and dependency direction: [architecture](docs/architecture.md). `routers → services → repositories → models`, with no reverse direction.

## Invariants and flows

- The app uses 86 three-digit master IDs, different from the legacy two-digit list. Do not merge lists by ID/name without a validated mapping.
- One nilai_indikator for province/region, annual/periodic. wilayah_kode is always filled, 65 for the province; periode NULL is annual, 1..N according to SEMESTERAN/TRIWULANAN/BULANAN. The label is derived by the service from periodisitas/bulan_rilis, not stored.
- Two partial unique indexes, annual and periodic, are required; a UNIQUE with a NULL periode lets duplicates through. Numeric keeps DB precision, the JSON contract stays a number.
- An operator submits the realization/target of their region with evidence. MENUNGGU_VERIFIKASI → only a VERIFIKATOR of region 65 decides → DISETUJUI/DITOLAK. Does not decide their own proposal. ADMIN can propose/monitor, but does not decide proposals through the current endpoint.
- A single proposal decision writes one fact in a status/audit transaction. A rejection does not change the public data. The bulk Data Fulfillment (Pemenuhan Data) is only for regency/city, one file/one decision; province operators use a single proposal.
- Admin master upload .xlsx → archive/checksum → validation/diff → atomic approval. A fact with a usulan_id is not overwritten even if the value is the same; provenance is protected. Identical values are skipped so that the update time/loaded counts are honest.
- Unit/periodicity/bulan_rilis from atribut_indikator.yaml only fill empty columns; a NULL after an admin choice is not treated as needing an overwrite. Period backfill after revision 0005.
- The classification of sasaran_visi/misi_agenda/arah_ie/indikator_induk is derived by transform/klasifikasi.py, not by the two callers scripts/ekspor_seed_indikator.py and src/etl/database.py.
- Data-driven ETL: sheet/column/year positions in workbook.yaml. Join the master workbook through Kategori/Kode Indikator, not ID Indikator.
- Empty is not zero. Achievement needs a verified direction, and realization/target in the same year; without that it is BELUM_ADA_DATA. The seed does not set the direction; the legacy heuristic has verified=0.
- Pearson with n < 4 is hidden; the non-causal note and the linear disclaimer stay. A snapshot does not invent history before recording started. [Full formulas](docs/aturan-analisis.md).
- No migration/seed on import; the schema is only Alembic. A contract change must come with tests/a reason.
- The old hash routes still redirect; do not create a new link #capaian without a slash.

## Security

Raw data, DB, datasets, evidence, archives, backups, and .env do not enter a commit; PIC names are only in the private penugasan_pic and not in the public API/export. Passwords are Argon2, never plain, returned, or logged. The validation of file extension/MIME/signature/size must not be weakened. Roles/regions and object access are enforced by the server, not only by the UI.

The access token is a Bearer of 2 hours, the refresh cookie is httpOnly for 24 hours on /api/v1/auth, SameSite strict/secure in production. api/client.js refreshes once on a 401; pages do not create their own retry. Logout keluarSesi deletes the cookie. Rotating secret_keys accepts the old ones, and new tokens are signed with the active secret_key. Production secrets are random, at least 32 characters. Do not trust X-Forwarded-For from an unrestricted source. The login limiter is still in process memory, not multi-instance.

## Working method

If `../../WORKFLOW.md` exists, this repo lives in the owner's workspace: read and follow the relevant workspace rules as an addition. If it does not exist, the instructions in this repo are enough; the absence of workspace docs or tools is not a blocker to developing the project.

The invariants, security, and verification in this file still apply in both
environments. If an additional rule conflicts with a repo rule, explain the
conflict. Do not weaken the invariants, security, or verification. Do not
overwrite someone else's working tree. Follow the heading structure that already
exists in each document. Session artifacts are not committed.

The UI/UX redesign ticket series runs from `.scratch/sebatik-ui-ux/issues/NN-*.md` (gitignored) with the master plan `SEBATIK_UI_UX_PLAN.md` at the same level; the mention "(tiket NN)" in a commit refers to that file, work blockers-first.

Look for context before editing; if the `.codegraph/` index exists, use it to find symbols, and if not, use text search. Comments and commits are in Indonesian, with the reason more useful than a repeat of the code. Backend `from __future__ import annotations`, Mapped, Indonesian function names in new modules; snake_case tables/columns and the enums in `models/enums.py`. Frontend functions without classes, pages use `api/endpoints.js`.

Local browser E2E uses headless Chromium with an isolated profile (`python -m pytest tests/e2e`); instructions in `docs/pengujian/e2e-lokal.md`. Access to the user's Chrome through an extension/CDP only when explicitly asked. Independent review before handoff; in herdr through the annotator, and handle `request_changes`/`reject`.

## Verification

| Change | Minimum |
|---|---|
| Documentation | git diff --check, standard headings, links/anchors/symlinks, claims against the source; archives byte-identical |
| Backend/service/API | Related unit/domain tests, API/OpenAPI contract, Ruff/format/mypy |
| Schema/loader | Migration up/down on SQLite and PostgreSQL, constraints/sequences, rollback, provenance and protected values |
| Frontend | bun run lint/test/build according to scope, route/theme/label/focus and role flows |
| Edge cases | Add a catalog entry + @pytest.mark.kasus, test_katalog_kasus matches in both directions |

tests/skenario uses a fresh Actor/DB. The API fixtures its own so it does not need office data; tests against the real source may skip if the source is missing. CI coverage at least 80%, PostgreSQL 16, lint/type/format/backend/frontend, dependency/workflow audits. The numbers 760 tests/88.57% coverage are a historical report, not a claim about the checkout or a current verification. E2E (except visual regression) is in the CI job `e2e`; failure traces are uploaded as an artifact.

## Definition of Done

The scope is met, invariants/roles/contracts are protected, the latest relevant verification is recorded with its limits, docs/links are correct, no data/secrets/session artifacts enter Git, other WIP is intact, review feedback is resolved. Commit/push/deploy/DB load only if the user gives permission for that action.

## References

[README](README.md); [PRODUCT](PRODUCT.md); [DESIGN](DESIGN.md); [architecture](docs/architecture.md); [API](docs/api.md); [database](docs/database.md); [operations](docs/operations.md); [development](docs/development.md); [ETL](docs/etl.md); [testing](docs/testing.md); [`docs/pengujian/`](docs/pengujian/); [analysis rules](docs/aturan-analisis.md); [data dictionary](docs/kamus-data.md); [limitations](docs/keterbatasan.md); [user guide](docs/panduan-pengguna.md); [one-page overview](docs/paparan-1-halaman.md). Main sources: `config.py`, `models/`, `alembic/versions/`, routers/schemas/services/repositories, `cli.py`, `workbook.yaml`, `package.json`/`bun.lock`, Docker/Compose, and CI.

## Skills

Repo-local skills: `fastapi` in the root `.claude/skills/` and `impeccable` (a local copy) in `frontend/.claude/skills/`; `api-design`, `backend-patterns`, and `vercel-react-best-practices` global when installed. The global Impeccable is used for the root PRODUCT/DESIGN.

| Skill | Use |
|---|---|
| api-design | REST: resources, status codes, pagination/filter/versioning |
| backend-patterns | Backend and queries |
| fastapi | Pydantic/dependency/streaming/serving the frontend |

A session opened from `frontend/` still sees the root skills; a harness that walks up the parents also sees the root skills — check the active harness's discovery, do not assume all harnesses load them automatically. CLAUDE.md stays a symlink to AGENTS.md.
