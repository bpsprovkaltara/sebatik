# Testing

These are SEBATIK-specific testing facts. Workspace-wide rules are in `../../TESTING.md`.

## Commands

| Scope | Command |
|---|---|
| Backend unit, API, integration and scenarios | `python -m pytest` |
| CI coverage | `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` |
| Frontend | `cd frontend && bun run test` |
| Browser E2E, excluding visual regression | `python -m pytest tests/e2e -v`; see [local E2E](pengujian/e2e-lokal.md) |

## Test database

Scenario and E2E tests build a session SQLite template (`bangun_templat`, Alembic migrations and seed), then copy it into a fresh `tmp_path` per test (`dunia_segar`). CI also runs migrations and tests with PostgreSQL 16. `python -m backend.app.cli seed-dev` seeds a development database and rejects production, non-local hosts and names other than `sebatik`, `*_dev` and `*_test`.

## Test accounts

The source of truth is `backend/app/akun_uji.py`; the shared test password is `Test1234!`.

| Username | Role | Area | Purpose |
|---|---|---|---|
| `admin` | ADMIN | 65 | Accounts and master upload |
| `verifikator` | VERIFIKATOR | 65 | Proposal decisions |
| `operator` | OPERATOR | 6501 Bulungan | Area proposals |
| `operator2` | OPERATOR | 6502 Malinau | Cross-area isolation |
| `nonaktif` | OPERATOR, disabled | 6501 | Login rejection |
| `tanpaunit` | OPERATOR | No area | Access rejection |

Scenario seeds also add `admin2` and `operator.65`; API contract tests provide their own fixtures.

## Scenarios

- [Edge-case catalogue](pengujian/katalog-kasus-batas.md), linked to `@pytest.mark.kasus` tests.
- [Operational and UAT scenarios](pengujian/skenario-operasional.md), organized by role.
- [Local E2E](pengujian/e2e-lokal.md) and visual regression.
