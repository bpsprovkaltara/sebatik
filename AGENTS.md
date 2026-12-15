# SEBATIK agent guide

## Project identity

SEBATIK monitors BPS North Kalimantan ISV–IUP data using FastAPI, SQLAlchemy, Alembic, React, Vite and a workbook/PDF ETL.

## Stack

See `docs/architecture.md` and `README.md`; dependency constraints and lockfiles are authoritative.

## Commands

```sh
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
python -m alembic -c backend/alembic.ini upgrade head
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

See `docs/development.md`, `docs/testing.md`, and `docs/etl.md` for CLI, seeds and ETL commands. Migrations, downgrades, seeds and ETL mutate data; verify the target and authorization. ETL output must use local temporary files, not `docs/`. Never use an application database as legacy staging output.

## Source of truth

The working tree, manifests, models, migrations, routers, services and CI precede contract tests and documentation. Requirements constraints do not prove resolved versions. Do not read or print private `.env` values or use office data as public fixtures.

## Structure / Layers

See `docs/architecture.md`: routers → services → repositories → models. ETL and CLI own their transaction boundaries; frontend uses `api/endpoints.js` and hash routes.

## Invariants and flows

- The 86 three-digit master indicator IDs differ from legacy two-digit IDs; map them explicitly.
- Values always have `wilayah_kode` (65 for province); annual `periode` is NULL, periodic values follow indicator frequency. Keep both partial unique indexes; derive period labels in services and preserve numeric precision.
- Operators submit evidence for their area; only a province verifier decides pending proposals and never their own. An approval writes one fact with status/audit transactionally; rejection does not change public facts. Bulk proposals are for district/city operators.
- Master spreadsheet upload requires archive/checksum, validation, diff and atomic approval; never overwrite facts with `usulan_id`. Skip identical values to preserve honest timestamps and counts.
- YAML attributes fill only empty columns; do not overwrite an admin selection. Classification belongs in `transform/klasifikasi.py`. ETL workbook positions come from `workbook.yaml`; join master by category and indicator code, not ID.
- Missing is not zero. Achievement requires verified direction and matching year; otherwise `BELUM_ADA_DATA`. Hide Pearson results for n < 4 and keep the non-causal disclaimer. Do not fabricate snapshot history.
- Never migrate or seed on import. Preserve old hash-route redirects and do not introduce new `#capaian` links without a slash.

## Security

Never commit raw data, databases, evidence, archives, backups or secrets; PIC names are private. Enforce area, role and object authorization server-side. Preserve Argon2, file extension/MIME/signature/size checks and token/cookie policies. Access tokens last two hours; refresh cookies are HTTP-only, scoped to `/api/v1/auth`, 24 hours, strict and secure in production. Rotate signing secrets without invalidating configured old keys; production secrets need 32 random characters. Never trust unrestricted `X-Forwarded-For`; login throttling is process-local.

## How to work

Follow the workspace rules in `../../WORKFLOW.md` when available. For linked worktrees, resolve the workspace from the main checkout using `git rev-parse --path-format=absolute --git-common-dir`. A standalone clone needs only this repository.

Preserve other work, check code before editing, and follow the documentation standard. Backend uses typed `Mapped` models and snake_case tables; frontend uses function components. Use headless Chromium for browser tests as documented in `docs/pengujian/e2e-lokal.md`.

## Verification

| Change | Minimum |
|---|---|
| Documentation | Check claims, headings, links and `git diff --check` |
| Backend/API | Relevant unit and API contract tests, Ruff and mypy |
| Schema/loader | Disposable SQLite and PostgreSQL migration, constraints, rollback and provenance tests |
| Frontend | Relevant lint, tests and build; verify affected roles and routes |
| Edge cases | Update the case catalogue and matching `@pytest.mark.kasus` tests |

CI coverage target is 80%; use synthetic fixtures and report skips and actual results.

## Definition of Done

Meet scope, preserve invariants, report proportional verification and limitations, resolve review feedback, and avoid committing secrets, user data or session artifacts. Commit, deploy or mutate shared databases only when authorized.

## References

`README.md`, `PRODUCT.md`, `DESIGN.md`, `docs/architecture.md`, `docs/api.md`, `docs/database.md`, `docs/development.md`, `docs/operations.md`, `docs/testing.md`, `docs/etl.md`, `docs/aturan-analisis.md`, `docs/kamus-data.md`, `docs/keterbatasan.md`, `docs/panduan-pengguna.md`, `docs/paparan-1-halaman.md`, `docs/pengujian/`.

<!-- SKILL-ROUTING:START -->
## Skills

| Skill | When to use |
|---|---|
| `verify-sebatik` | Optional: headless Chromium verification of SEBATIK UI flows and SQLite effects on an isolated test instance (`.claude/skills/verify-sebatik/features/`). |
<!-- SKILL-ROUTING:END -->
