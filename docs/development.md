# SEBATIK Development

## Prerequisites

Python >=3.11; .python-version 3.12, image python:3.12-slim. Bun 1.3.14 according to the packageManager field (CI reads it via bun-version-file); Node 22 is still available in CI for vitest and jsdom (30.0.1 asks for ^22.22.2 || ^24.15.0 || >=26.0.0). Check python --version and bun --version. The Python dependencies are requirements*.txt constraints, not a resolved lock. [Frontend versions](../README.md#teknologi).

## Local setup

Follow the [root quickstart](../README.md#mulai-cepat) for Windows and macOS/Linux. On Windows, pasang-sebatik.ps1 handles the environment/build/migration/accounts; jalankan-sebatik.ps1 serves the build on 8000. macOS run-dev-mac.sh needs .venv-sebatik and bun to be installed already, and the schema and seed prepared first. It does not migrate on import.

For two separate terminals after setup:

```sh
. .venv-sebatik/bin/activate
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

```sh
cd frontend
bun dev
```

Vite proxies /api to the backend on 8000. Without the office source, the indicator seed fixture allows exploration; the source ETL needs a copy of the source with restricted access. Do not run the legacy pipeline against the app DB.

## Environment

Copy .env.example and change it for your environment; do not read/spread the production .env in logs or reviews. A new SQLite is created through Alembic; moving an old DB goes through a separate script. The PostgreSQL host from a laptop is localhost on POSTGRES_HOST_PORT (default 5434), while the container uses db:5432. Variable names and deployment are in [operations](operations.md).

## Scripts

| Command from the root | Purpose |
|---|---|
| python -m alembic -c backend/alembic.ini upgrade head / downgrade -1 | Upgrade the schema / undo one revision after a backup |
| python -m backend.app.cli seed --tampilkan-sandi / seed-indikator / periksa | Accounts/regions, master fixture, readiness |
| python -m backend.app.cli perbarui-klasifikasi / perbarui-periode-satuan / perbarui-kelompok-makro | Incumbent backfill; period/unit needs upgrade 0005+ |
| python -m scripts.perbarui_rumus_latex | Install empty LaTeX from the derived master |
| python -m scripts.kelola_database transformasi / excel / validasi / muat | Datasets, [arguments/procedure](etl.md) |
| python scripts/migrasi_ke_skema_target.py --periksa / --jalankan | Legacy transfer; production only by an operator |
| python scripts/backup_sqlite.py | SQLite backup [operations](operations.md) |
| python -m pytest | Backend/ETL/scenario suite |
| python -m pytest --cov=backend/app --cov=src --cov-fail-under=80 | CI coverage gate |
| ruff check .; ruff format --check .; mypy backend src | Lint, format, types |
| bun dev / run build / run test / run lint / run format / run format:check in frontend | Scripts verbatim from package.json |

ETL audit/pipeline/metadata must have an explicit --output/--report under tmp/etl/; [safe examples](etl.md#source-zone-commands). Do not produce session reports in docs/.

## Branching and commits

A branch name describes the business function, without a tool name; for example feature/etl-database-postgresql. Comments/commit messages in Indonesian. A PR goes to the production branch approved by the operator; CI and review are required before merge. Do not put datasets, sources, evidence, archives, databases, or passwords into a commit.

## Flow for adding a feature

1. Understand the AGENTS invariants and the active model/API; read ../../WORKFLOW.md, use the PLAYBOOKS mode × scope.
2. For a schema: model → Alembic (review SQLite batch/PostgreSQL constraints) → repository → service → thin schema/route.
3. Write meaningful behavior and contract tests; the frontend uses api/endpoints.js, routing lib/rute.js.
4. Add edge cases to the catalog and the @pytest.mark.kasus test when adding a domain case.
5. Run the checks for the scope, document the contract/procedure, and hand over a concrete change for review.

## Code conventions

Backend from __future__ import annotations, SQLAlchemy Mapped, Indonesian function names in new modules, snake_case schemas, SCREAMING_SNAKE_CASE enums from models/enums.py. Comments explain the reason. Frontend JavaScript function components, without classes and without fetch in pages. The layer direction follows the [architecture](architecture.md); the actual tokens/fonts/styles follow [DESIGN](../DESIGN.md).

## Testing

Unit tests cover pure services, security, and architecture; API uses its own fixtures and does not need the office source; integration tests cover repositories/migrations/transactions; the real-source ETL may skip if the file is missing. tests/skenario uses a fresh DB per test and an Actor. The [catalog](pengujian/katalog-kasus-batas.md) and tests/unit/test_katalog_kasus.py must match in both directions.

Frontend component tests declare jsdom per file (`/* @vitest-environment jsdom */`). For Radix components (Select/Popover/Dialog/Sheet/cmdk), import `frontend/src/test-utils/radix.js`: it installs the jsdom polyfills and provides a `tekan` helper that waits two macrotask rounds — Radix defers Select focus navigation and the FocusScope focus restore to `setTimeout(0)`, so a focus assertion after only one round becomes intermittent.

CI .github/workflows/ci.yml runs Ruff/format/mypy, upgrade head/downgrade base on PostgreSQL 16, pytest coverage of at least 80%, bun frozen install/run format:check/lint/test/build, pip-audit, and zizmor. The test/coverage numbers in old reports are historical; they are not proof about the current checkout. Docs-only changes are verified through the diff, headings, links, and the source, without claiming the app suite has run.

Browser E2E runs in the CI job `e2e` on every PR (visual regression stays local); the [local procedure](pengujian/e2e-lokal.md) runs an isolated headless Chromium by default. CDP to the user's Chrome is explicit opt-in only through `SEBATIK_E2E_CDP`.

The uniform test accounts (`admin`, `verifikator`, `operator`, `operator2`, `nonaktif`, `tanpaunit`; password `Test1234!`) are defined in backend/app/akun_uji.py and used by the scenario seeds and E2E. `python -m backend.app.cli seed-dev` plants them in the local dev database (`sebatik`, `*_dev`, `*_test`) and is rejected in production; add `--timpa` once if `admin` was already created by `cli seed`. The [UAT](pengujian/skenario-operasional.md) keeps the role/API/UI scenarios.

## Debugging

- no such column: make sure the DB URL/schema is right; an old DB is not the new app schema. Check Alembic, then use the legacy transfer, not create_all on import.
- 401: api/client.js refreshes once and then retries; do not add a page retry. Logout must go through keluarSesi.
- 403 after a seed login: change the initial password; the account must also be active and match the role/region.
- BELUM_ADA_DATA: check the realization, the same-year target, the verified direction; this can be the correct data state.
- Broken import/dependencies: use the full requirements-dev.txt environment; .runtime-packages is not a replacement for an environment.

## Contributing

A PR contains the reason, the contract, a manifest/checksum for datasets without private data, verification evidence, deployment/rollback, and the limits that were not tested. Review changes through the annotator according to the workspace, and resolve request_changes/reject. The local skill routing is maintained by hand based on the real folders, not by the global skill-sync. [AGENTS](../AGENTS.md).
