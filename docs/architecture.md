# SEBATIK Architecture

## Principles

One master indicator dimension, one value fact table, and a separation of HTTP → business → query → ORM. Datasets/proposals pass explicit validation and a decision before publication. There is no migration when a module is imported.

## Tech stack

FastAPI, SQLAlchemy 2, Alembic, local SQLite/PostgreSQL 16 in Compose/CI; openpyxl/pdfplumber in the source zone. React 19.2.8, Vite 8.2.2, Recharts 3.10.1, React Router 7.18.2 HashRouter, Tailwind 3.4.19, KaTeX 0.18.4 from frontend/bun.lock. Python uses the requirements.txt constraints, not a resolved lock. [Full stack](../README.md#teknologi).

## System context

```mermaid
flowchart LR
  P[Visitor] --> WEB[React SPA]
  O[Regional operator] --> WEB
  V[Provincial verifier / Admin] --> WEB
  WEB --> API[FastAPI /api/v1]
  API --> DB[(Local SQLite / PostgreSQL 16)]
  API --> F[Evidence and archives in a volume]
  X[Classified Excel / JSON] --> ETL[Dataset validation / preview]
  ETL --> API
  PDF[PDF metadata] --> Z[Source zone and manual checks]
  DB --> B[pg_dump / SQLite backup]
```

Cloudflare HTTPS → Coolify proxy → Docker network → application is the recorded domain deployment. The production frontend built by Vite is served by FastAPI; Vite dev on 5173 proxies /api to Uvicorn 8000. PDF/SQLite staging does not replace the Alembic schema.

## Structure and layers

| Path | Responsibility |
|---|---|
| backend/app/main.py | create_app, middleware, handlers, routers, frontend mount |
| backend/app/config.py | Settings, SEBATIK_* configuration |
| backend/app/routers/, schemas/ | Thin HTTP, Pydantic response_model per domain |
| backend/app/services/ | Business, payloads, rejections without FastAPI |
| backend/app/repositories/, models/ | ORM queries, consolidated models |
| backend/app/deps.py, security.py, middleware.py | Session, profile/role, JWT/Argon2, headers |
| backend/app/cli.py, backend/alembic/ | Seed, checks, backfill, migrations |
| src/etl/ | Extract/transform/load staging, configuration, JSON datasets, metadata |
| frontend/src/ | App.jsx router; api, pages, components, context, hooks, lib, ui, tokens, Brand, styles |
| scripts/, tools/ | Datasets, legacy transfer, backup, metadata/formulas, diagrams; classification import |
| tests/ | Unit, API, integration, scenarios, manual E2E |

The normal direction is `routers → services → repositories → models`. The ETL/CLI loaders access the session/models/repositories for transactions; that exception does not loosen the routers. Pages use api/endpoints.js, with no fetch of their own. Routes are consolidated in frontend/src/lib/rute.js; the old hash redirects are kept.

## Request flow

```mermaid
sequenceDiagram
  participant O as Regional operator
  participant H as Router/dependency
  participant S as Service
  participant D as Database
  participant V as Verifier/Admin
  O->>H: Login, change password, proposal + evidence
  H->>S: Active profile and validated region
  S->>D: Proposal MENUNGGU_VERIFIKASI + evidence
  V->>H: Decision, reason if rejected
  H->>S: Role and the ban on self-verification
  S->>D: One transaction: status + audit + fact if approved
  D-->>S: Commit or rollback of the whole transaction
```

An approved single proposal updates one fact; a rejection does not change the public value. A regency/city bulk proposal stays one file/one decision; its values are re-parsed at decision time and the change is atomic. A province operator uses a single proposal. Admin upload: Excel → validated dataset → diff → approval; a fact with a usulan_id is protected even if the number is the same.

## Security model

The roles are ADMIN, OPERATOR, VERIFIKATOR, PENGUNJUNG (visitor). An operator is limited to their region; a verifier has region 65 and must not decide their own proposal. Profile/token reading is separate from authorization; an inactive account is rejected, and the obligation to change the password limits privileged access.

The Bearer access token with a 2-hour TTL is stored by the frontend in localStorage; the 24-hour refresh is in an httpOnly cookie, SameSite strict, secure in production, path /api/v1/auth. The client refreshes once on a 401; keluarSesi deletes the cookie. Rotation accepts old keys. The login limiter is still memory per process, not yet distributed.

The private PIC is not exposed publicly. Evidence/archives on the filesystem carry checksums; secrets/source data do not go into Git. [API](api.md), [operations](operations.md).

## External integrations

The office's Excel/PDF/JSON are not a network dependency of the endpoints. Fonts are bundled locally. Coolify/Cloudflare manage the domain, HTTPS/proxy. Forwarded headers are only trusted if access to the application is really restricted to a controlled proxy.

## Lint contract

tests/unit/test_arsitektur.py guards that routers have no select, loops, or large response dicts (>5 keys), that services have no FastAPI, that SQL text is only in repositories with the model-schema exceptions the tests allow, and the domain services. tests/api/test_kontrak_openapi.py guards that the JSON response_model is a named component. Ruff/mypy/ESLint complete the [CI](development.md#testing).

## Design decisions

- The two-digit ETL list differs from the three-digit master; the app chooses the 86 master IDs ISV-001/IUP-001. Legacy stays a source/staging zone and does not replace the app DB.
- Six old fact tables became nilai_indikator; the province is an explicit 65, with two partial unique indexes for annual/periodic.
- The good direction must be verified for achievement; the seed fixture does not fill it.
- The contract tests have their own fixtures so they stay meaningful without the office source. A real PostgreSQL CI is needed for column lengths/sequences.
- kode_sdgs is Text so that long descriptions stay whole; a downgrade can fail if it exceeds the old limit.

There is no numbered ADR in the repo yet. Old findings/plans are kept identical in the workspace archive; decisions that apply are recorded here and in [database](database.md).

## Exceptions

The old PNG diagrams in images/diagram-sistem/ are kept as a historical illustration; they were made before the PostgreSQL/period changes. The Mermaid diagrams and the schema source here/in database are the actual references.
