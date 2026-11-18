# Testing

Fakta testing SEBATIK. Aturan universal (DB disposable, akun seragam, browser
headless) ada di `TESTING.md` workspace dan tidak disalin di sini.

## Perintah

| Lingkup | Perintah |
|---|---|
| Backend unit/API/integrasi/skenario | `python -m pytest` |
| Coverage seperti CI | `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` |
| Frontend | `cd frontend && bun run test` |
| E2E browser (job CI `e2e`, tanpa visual) | `scripts/browser-slot.sh python -m pytest tests/e2e -v`, lihat [E2E lokal](pengujian/e2e-lokal.md) |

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

## Profil lane

Sebatik adalah FastAPI dengan SPA React (`TESTING.md` §9). Bobot utama test ada di pytest terhadap API, integrasi, dan skenario operasional dengan SQLite per sesi. Lane browser (`tests/e2e`) hanya untuk smoke matriks peran dan beberapa journey UI, lewat pytest-playwright. Test baru untuk logika, kontrak API, atau otorisasi masuk ke pytest API, bukan ke E2E. Lane browser memakai satu browser per sesi pytest dan satu context per tes, tanpa xdist (`TESTING.md` §5e).

## Skenario

- [Katalog kasus batas](pengujian/katalog-kasus-batas.md), dipasangkan ke tes
  lewat `@pytest.mark.kasus`.
- [Skenario operasional/UAT](pengujian/skenario-operasional.md) per peran.
- [E2E lokal](pengujian/e2e-lokal.md) dan regresi visual.

## Skill verifikasi

[verify-sebatik](../.claude/skills/verify-sebatik/SKILL.md) dan [peta fitur](../.claude/skills/verify-sebatik/features/README.md) memakai fixture E2E terisolasi. Helper utama membuktikan pengiriman usulan dan baris database uji; alur lain tersedia lewat skenario E2E pada peta.
