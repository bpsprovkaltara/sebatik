# SEBATIK

Sistem Evaluasi dan Basis Analitik Terpadu Indikator Kaltara is a dashboard for BPS North Kalimantan to monitor ISV–IUP indicator availability and achievement. The recorded deployment is <https://sebatik.kaltarastats.id>; an operator confirms service status through its health check.

## Features

- Indicator explorer, achievement, insight, validity, analytics, CSV/XLSX exports and ZIP data packages.
- A master of 86 indicators across province `65` and areas Bulungan `6501`, Malinau `6502`, Nunukan `6503`, Tana Tidung `6504` and Tarakan `6571`.
- Area operators propose actual/target values with evidence; province verifiers decide and approved facts become public.
- Administrators manage accounts and indicators, verify direction through the API, and preview and approve spreadsheet uploads. Facts with `usulan_id` are protected from bulk overwrites.
- Missing values are not zero. Achievement requires verified direction; correlation is hidden when `n < 4` and is not causal evidence.

## Technology

| Area | Version and source |
|---|---|
| Python | `>=3.11` in pyproject; `.python-version` and image use 3.12 |
| Backend | FastAPI `>=0.115,<1`, SQLAlchemy `>=2.0,<3`, Alembic `>=1.13,<2`, psycopg `>=3.2,<4`; constraints, not locked resolutions |
| Data | SQLite for single installation; PostgreSQL 16 in Compose/CI; openpyxl, pdfplumber and rapidfuzz in the source zone |
| Frontend | React 19.2.8, Vite 8.2.2, React Router 7.18.2, Recharts 3.10.1, Tailwind 3.4.19 and KaTeX 0.18.4 from `frontend/bun.lock` |
| Frontend tools | Bun 1.3.14 in Docker/CI, Node 22 in CI for vitest/jsdom; Vitest 4.1.11, ESLint 10.8.1 and Prettier 3.9.6 from the lockfile |

## Quick start

On Windows, from the repository root:

```powershell
.\pasang-sebatik.ps1
.\jalankan-sebatik.ps1
```

The installer prepares the environment, dependencies, frontend build, migrations and initial account. Its random password is shown once; store it securely and change it at first login. Open <http://localhost:8000> and interactive OpenAPI at <http://localhost:8000/api/docs>.

On macOS/Linux, prepare the environment first:

```sh
python3 -m venv .venv-sebatik
. .venv-sebatik/bin/activate
python -m pip install -r requirements-dev.txt
cp .env.example .env
mkdir -p data/processed
python -m alembic -c backend/alembic.ini upgrade head
python -m backend.app.cli seed --tampilkan-sandi
python -m backend.app.cli seed-indikator
cd frontend
bun install --frozen-lockfile
cd ..
bash run-dev-mac.sh
```

Configure `.env` before migration. The launcher uses `.venv-sebatik/bin/python` and Bun, starts the backend on 8000 and frontend at <http://localhost:5173>, and stops both with Ctrl-C. See [development](docs/development.md).

## Deployment

Compose provides PostgreSQL, migrations, the app and daily backups with 30-file retention. The Docker entrypoint retries migrations and performs idempotent indicator seeding and macro-group/LaTeX updates; accounts are seeded separately. See [operations](docs/operations.md) for internal deployment, dataset loading and rollback.

## Contributing

Read [AGENTS.md](AGENTS.md) and [development](docs/development.md). Contract changes require relevant tests and a rationale. Store datasets in access-controlled internal storage.

## Security

Do not commit `.env`, passwords, databases, source workbooks/PDFs, evidence or upload archives. PIC names are private and excluded from public API and exports. Production secrets require at least 32 characters. Security reporting contact: operator fills this in — not set yet.

## Documentation

| Document | Contents |
|---|---|
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | Agent instructions; CLAUDE is a symlink |
| [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) | Product and visual direction |
| [Architecture](docs/architecture.md), [API](docs/api.md), [database](docs/database.md) | Layers, contracts, entities and migrations |
| [Operations](docs/operations.md), [development](docs/development.md), [frontend](frontend/README.md) | Deployment, setup, commands and conventions |
| [Testing](docs/testing.md), [local E2E](docs/pengujian/e2e-lokal.md) | Test commands and browser checks |
| [ETL](docs/etl.md), [analysis rules](docs/aturan-analisis.md) | Provenance, parsing, formulas and interpretation |
| [Data dictionary](docs/kamus-data.md), [limitations](docs/keterbatasan.md) | Terms and usage limits |
| [User guide](docs/panduan-pengguna.md), [one-page brief](docs/paparan-1-halaman.md) | Usage and stakeholder summary |
| [Operational scenarios](docs/pengujian/skenario-operasional.md), [edge cases](docs/pengujian/katalog-kasus-batas.md) | UAT and test catalogue |

Historical diagrams and screenshots live in `docs/images/`. Archived plans and reports are under `../../00-notes/arsip/sebatik/2026-10-04-standardisasi/`; their results are historical.
