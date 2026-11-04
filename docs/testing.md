# Testing

Fakta testing SEBATIK. Aturan universal (DB disposable, akun seragam, browser
headless) ada di `TESTING.md` workspace dan tidak disalin di sini.

## Lane dan perintah

Lane (TESTING.md §10): `python` (root), `browser` (`frontend/`), `e2e-python`
(root, pytest + Playwright Python), `docker`.

| Lingkup | Perintah |
|---|---|
| Backend unit/API/integrasi/skenario | `python -m pytest` |
| Coverage seperti CI | `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` |
| Frontend cepat (lint + typecheck + tes) | `cd frontend && bun run check` |
| Frontend coverage seperti CI | `cd frontend && bun run test:coverage` |
| E2E browser (job CI `e2e`, termasuk axe) | `python -m pytest tests/e2e -v`, lihat [E2E lokal](pengujian/e2e-lokal.md) |

- Frontend (vitest + jsdom) berjalan di Node 24 dari `.node-version` root; job
  CI `frontend` membacanya lewat `setup-node` `node-version-file`.
- Lint uji: `@vitest/eslint-plugin` (`expect-expect`, `no-focused-tests`,
  `no-disabled-tests`, `no-conditional-expect`, `valid-expect`,
  `no-identical-title`) dan `require-description` untuk setiap
  `eslint-disable`.
- Flaky = gagal: vitest tanpa retry dan `allowOnly: false`; pytest memuat
  `-p no:rerunfailures`, jadi `--reruns` ditolak.

## Coverage frontend

V8, `include` `src/**/*.{js,jsx}` (tanpa berkas uji dan `src/test-utils/`),
ambang di `frontend/vite.config.js`. Ambang = lantai baseline; hanya boleh naik
sampai 80 (TESTING.md §5a).

| Metrik | Baseline | Threshold | Measured on | Follow-up |
|---|---|---|---|---|
| lines | 75.1% | 75 | 2026-11-04 | (issue coverage 80%, belum dibuat) |
| functions | 64.79% | 64 | 2026-11-04 | idem |
| branches | 65.3% | 65 | 2026-11-04 | idem |
| statements | 72.93% | 72 | 2026-11-04 | idem |

Backend sudah memenuhi target: `--cov-fail-under=80`.

## Basis data test

- `tests/skenario` dan `tests/e2e` membangun satu templat SQLite per sesi
  (`bangun_templat`, migrasi Alembic + benih) lalu menyalinnya ke berkas segar
  per tes di `tmp_path` (`dunia_segar`). Tidak ada DB bersama yang ditulis.
- CI menjalankan `alembic upgrade head`/`downgrade base` dan pytest pada
  PostgreSQL 16 service container.
- Basis data dev diisi akun uji lewat `python -m backend.app.cli seed-dev`.
  Perintah ini menolak `SEBATIK_ENVIRONMENT=production`, host non-lokal, dan
  nama selain `sebatik`, `*_dev`, `*_test`.

## Akun uji

Sumber tunggal: `backend/app/akun_uji.py`. Sandi semua akun `Test1234!`.

| Username | Peran | Wilayah | Untuk |
|---|---|---|---|
| `admin` | ADMIN | 65 | kelola akun, unggah master |
| `verifikator` | VERIFIKATOR | 65 | memutus usulan |
| `operator` | OPERATOR | 6501 Bulungan | mengirim usulan wilayah |
| `operator2` | OPERATOR | 6502 Malinau | isolasi data antarwilayah |
| `nonaktif` | OPERATOR, nonaktif | 6501 | login harus gagal |
| `tanpaunit` | OPERATOR | tanpa wilayah | penolakan akses tanpa wilayah |

Benih skenario (`tests/skenario/benih.py`) menambah `admin2` dan
`operator.65` (operator provinsi). Kontrak API di `tests/api/conftest.py`
memakai fixture sendiri yang meniru nama akun `cli seed`.

## Skenario

- [Katalog kasus batas](pengujian/katalog-kasus-batas.md), dipasangkan ke tes
  lewat `@pytest.mark.kasus`.
- [Skenario operasional/UAT](pengujian/skenario-operasional.md) per peran.
- [E2E lokal](pengujian/e2e-lokal.md): axe, tata letak, dan kontras.
