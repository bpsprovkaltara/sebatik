# SEBATIK architecture

## Principles

A single master indicator dimension and value-fact table support the HTTP → business → query → ORM separation. Datasets and proposals require validation and an explicit decision before publication. Imports never run migrations.

## Tech stack

FastAPI, SQLAlchemy 2 and Alembic support local SQLite and PostgreSQL 16 in Compose/CI. Source processing uses openpyxl and pdfplumber. `frontend/bun.lock` resolves React 19.2.8, Vite 8.2.2, Recharts 3.10.1, React Router 7.18.2 with HashRouter, Tailwind 3.4.19 and KaTeX 0.18.4. Python `requirements.txt` contains constraints rather than resolved versions.

## System context

```mermaid
flowchart LR
  Visitor --> Web[React SPA]
  Operator --> Web
  Verifier[Province verifier / administrator] --> Web
  Web --> API[FastAPI /api/v1]
  API --> DB[(SQLite / PostgreSQL 16)]
  API --> Files[Evidence and archives]
  Excel[Excel / classified JSON] --> ETL[Dataset validation and preview]
  ETL --> API
  PDF[Metadata PDF] --> Source[Source zone and manual review]
  DB --> Backup[Database backup]
```

The documented domain deployment uses Cloudflare HTTPS, a Coolify proxy and Docker networking. FastAPI serves the production Vite build; Vite development on 5173 proxies `/api` to Uvicorn on 8000. PDF and SQLite staging do not replace the Alembic schema.

## Structure and layers

| Path | Responsibility |
|---|---|
| `backend/app/main.py`, `config.py` | Application assembly, middleware and settings |
| `backend/app/routers/`, `schemas/` | Thin HTTP and per-domain response models |
| `backend/app/services/` | Business behavior independent of FastAPI |
| `backend/app/repositories/`, `models/` | ORM queries and models |
| `backend/app/deps.py`, `security.py`, `middleware.py` | Sessions, roles, JWT/Argon2 and headers |
| `backend/app/cli.py`, `backend/alembic/` | Seeds, checks, backfills and migrations |
| `src/etl/` | Staging extraction, transformation, loading and metadata |
| `frontend/src/` | Router, API client, pages, UI and styles |
| `scripts/`, `tools/`, `tests/` | Data operations, transformations and verification |

The usual direction is `routers → services → repositories → models`. ETL and CLI loaders access sessions and models for their own transactions; this exception does not relax router boundaries. Pages use `api/endpoints.js`; routes are centralized in `frontend/src/lib/rute.js` with legacy hash redirects.

## Request flow

```mermaid
sequenceDiagram
  participant O as Area operator
  participant H as Router and dependency
  participant S as Service
  participant D as Database
  participant V as Verifier
  O->>H: Login and submit proposal with evidence
  H->>S: Validate active profile and area
  S->>D: Store pending proposal and evidence
  V->>H: Decision and rejection reason
  H->>S: Check role and self-verification prohibition
  S->>D: Atomic status, audit and approved fact
```

An approved individual proposal updates one fact; rejection does not change public values. District/city bulk files have one decision and are reparsed atomically. Province operators use individual proposals. Admin upload validates a dataset, presents a diff and requires approval; facts with `usulan_id` are protected.

## Security model

Roles are ADMIN, OPERATOR, VERIFIKATOR and PENGUNJUNG. Operators are area-scoped; verifiers belong to area 65 and cannot decide their own proposals. Disabled accounts are rejected and required password changes restrict privileged access.

Bearer access tokens last two hours; refresh cookies last 24 hours and are HTTP-only, SameSite strict, production-secure and scoped to `/api/v1/auth`. The client refreshes once on 401; logout clears the cookie. Key rotation accepts configured old keys. Login throttling is process-local. PIC data stays private; evidence and archives use filesystem checksums and source data/secrets stay out of Git. See [API](api.md) and [operations](operations.md).

## External integrations

Office Excel, PDF and JSON files are not network dependencies for API requests; fonts are bundled locally. Coolify and Cloudflare provide domain, HTTPS and proxy services. Trust forwarded headers only when application access is restricted to controlled proxies.

## Lint contract

`tests/unit/test_arsitektur.py` checks router, service and SQL layering; `tests/api/test_kontrak_openapi.py` checks named JSON response models. Ruff, mypy and ESLint supplement these tests; see [testing](development.md#testing).

## Design decisions

- Legacy ETL two-digit IDs differ from the 86 three-digit master IDs; staging does not replace the application database.
- Legacy fact tables converge on `nilai_indikator`, with province area 65 and partial unique indexes for annual and periodic values.
- Achievement requires verified direction; the seed does not set it.
- Contract tests use independent fixtures; PostgreSQL CI covers behavior such as column lengths and sequences.
- `kode_sdgs` is Text to preserve long descriptions; downgrade may fail if data exceeds the old limit.

No numbered ADR exists in this revision; older plans and findings are archived in the workspace. See [database](database.md).

## Exceptions

Older PNG system diagrams under `images/diagram-sistem/` are historical illustrations predating PostgreSQL and period changes. The Mermaid diagram and current schema are authoritative.
