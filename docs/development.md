# SEBATIK development

## Prerequisites

Python >=3.11; `.python-version` and `python:3.12-slim` use 3.12. Bun 1.3.14 follows `packageManager`; CI also uses Node 22 for Vitest/jsdom. Verify `python --version` and `bun --version`. Python requirements specify constraints rather than a resolved lock. See [technology](../README.md#technology).

## Local setup

Follow the [quick start](../README.md#quick-start) for Windows or macOS/Linux. Windows `pasang-sebatik.ps1` prepares the environment, build, migrations and account; `jalankan-sebatik.ps1` serves the build on port 8000. `run-dev-mac.sh` requires `.venv-sebatik`, Bun, schema and seed prepared in advance. Imports do not run migrations.

To run two terminals after setup:

```sh
. .venv-sebatik/bin/activate
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

```sh
cd frontend
bun dev
```

Vite proxies `/api` to the backend. Indicator seed fixtures allow exploration without office sources; source ETL requires access-controlled copies. Never run the legacy pipeline against the application database.

## Environment

Copy `.env.example` and configure the environment; do not read or expose production `.env` values in logs or reviews. Alembic creates a new SQLite schema; a separate script moves legacy data. PostgreSQL from the host uses localhost and `POSTGRES_HOST_PORT` (default 5434), while containers use `db:5432`. See [operations](operations.md).

## Scripts

| Root command | Purpose |
|---|---|
| `python -m alembic -c backend/alembic.ini upgrade head` / `downgrade -1` | Upgrade or roll back one revision after backup |
| `python -m backend.app.cli seed --tampilkan-sandi` / `seed-indikator` / `periksa` | Accounts/areas, indicator fixtures, readiness |
| `python -m backend.app.cli perbarui-klasifikasi` / `perbarui-periode-satuan` / `perbarui-kelompok-makro` | Existing backfills; period/unit needs revision 0005+ |
| `python -m scripts.perbarui_rumus_latex` | Fill missing LaTeX from derived master |
| `python -m scripts.kelola_database transformasi` / `excel` / `validasi` / `muat` | Dataset operations; see [ETL](etl.md) |
| `python scripts/migrasi_ke_skema_target.py --periksa` / `--jalankan` | Legacy transfer; production is operator-only |
| `python scripts/backup_sqlite.py` | SQLite backup |
| `python -m pytest` | Backend, ETL and scenario suite |
| `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` | CI coverage gate |
| `ruff check .`, `ruff format --check .`, `mypy backend src` | Lint, format and typing |
| `bun dev`, `bun run build`, `bun run test`, `bun run lint`, `bun run format`, `bun run format:check` in `frontend/` | Frontend scripts |

ETL audit, pipeline and metadata commands must write explicit `--output`/`--report` paths under `tmp/etl/`; see [source-zone commands](etl.md). Do not generate session reports in `docs/`.

## Branching and commits

Use business-oriented branch names without tool names, such as `feature/etl-database-postgresql`. Comments and commit messages use Indonesian. PRs target the operator-approved production branch with CI and review before merge. Do not commit datasets, source files, evidence, archives, databases or passwords.

## Adding a feature

1. Understand active models, APIs and `AGENTS.md` invariants; follow the workspace workflow when present.
2. For schema work, proceed model → Alembic (review SQLite batch and PostgreSQL constraints) → repository → service → schema/thin route.
3. Add meaningful behavior and contract tests. Frontend uses `api/endpoints.js` and `lib/rute.js`.
4. Add domain edge cases to the catalogue and corresponding `@pytest.mark.kasus` tests.
5. Run scope-appropriate checks, document contracts and procedures, and review the diff.

## Code conventions

Backend modules use `from __future__ import annotations`, SQLAlchemy `Mapped`, Indonesian function names for new modules, snake_case schema and SCREAMING_SNAKE_CASE enums in `models/enums.py`. Comments explain why. Frontend uses JavaScript function components without page-level fetches. Follow [architecture](architecture.md) and [DESIGN](../DESIGN.md).

## Testing

Unit tests cover pure services, security and architecture. API tests use independent fixtures; integration tests cover repositories, migrations and transactions. Source ETL tests may skip when source files are absent. `tests/skenario` uses a fresh database and actor for each test. The [edge-case catalogue](pengujian/katalog-kasus-batas.md) and `tests/unit/test_katalog_kasus.py` must agree in both directions.

Frontend component tests declare jsdom per file (`/* @vitest-environment jsdom */`). Radix tests import `frontend/src/test-utils/radix.js`, which provides polyfills and a `tekan` helper waiting two macrotask turns for deferred focus behavior.

CI runs Ruff/format/mypy, PostgreSQL 16 migration upgrade/downgrade, pytest coverage >=80%, frontend frozen install/format/lint/test/build, pip-audit and zizmor. Old test counts and coverage are historical. E2E CI runs on PRs except visual regression; [local E2E](pengujian/e2e-lokal.md) uses isolated headless Chromium. CDP to the user's Chrome is explicit opt-in only.

Test accounts and fixtures live in `backend/app/akun_uji.py`; `python -m backend.app.cli seed-dev` seeds only guarded local development databases (`sebatik`, `*_dev`, `*_test`). Add `--timpa` once if an admin account was already created. See [testing](testing.md) and [UAT](pengujian/skenario-operasional.md).

## Debugging

- Missing column: confirm database URL and Alembic revision; move legacy data with the dedicated script, never `create_all` on import.
- 401: `api/client.js` refreshes and retries once; do not add page retries. Logout uses `keluarSesi`.
- 403 after seed login: change the initial password and verify active role/area.
- `BELUM_ADA_DATA`: check actual value, same-year target and verified direction; this may be a correct data state.
- Dependency errors: use the complete `requirements-dev.txt` environment, not `.runtime-packages` alone.

## Contributing

Describe rationale, contracts, dataset manifest/checksum without private data, actual verification, deployment/rollback and untested limits. Follow the workspace review gate and resolve review feedback. See [AGENTS](../AGENTS.md).
