# Testing

SEBATIK testing facts. The universal rules (disposable DB, uniform accounts,
headless browser) are in the workspace `TESTING.md` and are not copied here.

## Commands

| Scope | Command |
|---|---|
| Backend unit/API/integration/scenarios | `python -m pytest` |
| Coverage as in CI | `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` |
| Frontend | `cd frontend && pnpm test` |
| Browser E2E (CI job `e2e`, no visual) | `python -m pytest tests/e2e -v`, see [local E2E](pengujian/e2e-lokal.md) |

## Test database

- `tests/skenario` and `tests/e2e` build one SQLite template per session
  (`bangun_templat`, Alembic migration + seed) and then copy it to a fresh file
  per test in `tmp_path` (`dunia_segar`). No shared DB is written to.
- CI runs `alembic upgrade head`/`downgrade base` and pytest on a
  PostgreSQL 16 service container.
- The dev database is filled with test accounts through `python -m backend.app.cli seed-dev`.
  This command rejects `SEBATIK_ENVIRONMENT=production`, non-local hosts, and
  names other than `sebatik`, `*_dev`, `*_test`.

## Test accounts

Single source: `backend/app/akun_uji.py`. The password of every account is `Test1234!`.

| Username | Role | Region | For |
|---|---|---|---|
| `admin` | ADMIN | 65 | manage accounts, upload the master |
| `verifikator` | VERIFIKATOR | 65 | decide proposals |
| `operator` | OPERATOR | 6501 Bulungan | submit region proposals |
| `operator2` | OPERATOR | 6502 Malinau | data isolation between regions |
| `nonaktif` | OPERATOR, inactive | 6501 | login must fail |
| `tanpaunit` | OPERATOR | no region | rejecting access without a region |

The scenario seed (`tests/skenario/benih.py`) adds `admin2` and
`operator.65` (a province operator). The API contracts in `tests/api/conftest.py`
use their own fixtures that mimic the account names of `cli seed`.

## Scenarios

- The [edge case catalog](pengujian/katalog-kasus-batas.md), paired with tests
  through `@pytest.mark.kasus`.
- The [operational/UAT scenarios](pengujian/skenario-operasional.md) per role.
- [Local E2E](pengujian/e2e-lokal.md) and visual regression.
