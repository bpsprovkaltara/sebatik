# Pengembangan SEBATIK

## Prasyarat

Python >=3.11; .python-version 3.12, image python:3.12-slim. Bun 1.3.14 sesuai field packageManager (CI membacanya via bun-version-file); Node 24 dipin di `.node-version` root untuk vitest dan jsdom (CI membacanya via node-version-file). Periksa python --version dan bun --version. Dependensi Python berupa constraints requirements*.txt, bukan resolved lock. [Versi frontend](../README.md#teknologi).

## Setup lokal

Ikuti [quickstart root](../README.md#mulai-cepat) untuk Windows dan macOS/Linux. Windows pasang-sebatik.ps1 menangani environment/build/migrasi/akun; jalankan-sebatik.ps1 melayani build di 8000. macOS run-dev-mac.sh memerlukan .venv-sebatik dan bun yang sudah dipasang, serta schema dan seed disiapkan dahulu. Tidak memigrasikan saat import.

Untuk dua terminal terpisah setelah setup:

```sh
. .venv-sebatik/bin/activate
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

```sh
cd frontend
bun dev
```

Vite mem-proxy /api ke backend 8000. Tanpa source kantor, fixture seed indikator memungkinkan eksplorasi; ETL sumber memerlukan salinan sumber berakses terbatas. Jangan menjalankan pipeline legacy terhadap DB aplikasi.

## Environment

Salin .env.example dan ubah sesuai environment; jangan membaca/menyebarkan .env produksi dalam log atau review. SQLite baru dibuat melalui Alembic; pemindahan DB lama melalui skrip terpisah. PostgreSQL host dari laptop adalah localhost pada POSTGRES_HOST_PORT (default 5434), sedangkan container memakai db:5432. Nama variabel dan deployment ada di [operasional](operations.md).

## Scripts

| Command dari root | Fungsi |
|---|---|
| python -m alembic -c backend/alembic.ini upgrade head / downgrade -1 | Naik schema / batalkan satu revisi setelah backup |
| python -m backend.app.cli seed --tampilkan-sandi / seed-indikator / periksa | Akun/wilayah, fixture master, kesiapan |
| python -m backend.app.cli perbarui-klasifikasi / perbarui-periode-satuan / perbarui-kelompok-makro | Backfill incumbent; periode/satuan butuh upgrade 0005+ |
| python -m scripts.perbarui_rumus_latex | Pasang LaTeX kosong dari master turunan |
| python -m scripts.kelola_database transformasi / excel / validasi / muat | Dataset, [argumen/prosedur](etl.md) |
| python scripts/migrasi_ke_skema_target.py --periksa / --jalankan | Pemindahan legacy; produksi hanya operator |
| python scripts/backup_sqlite.py | Backup SQLite [operasional](operations.md) |
| python -m pytest | Suite backend/ETL/skenario |
| python -m pytest --cov=backend/app --cov=src --cov-fail-under=80 | Gerbang coverage CI |
| ruff check .; ruff format --check .; mypy backend src | Lint, format, tipe |
| bun dev / run build / run test / run lint / run format / run format:check di frontend | Scripts verbatim package.json |

ETL audit/pipeline/metadata harus --output/--report eksplisit tmp/etl/; [contoh aman](etl.md#perintah-zona-sumber). Jangan menghasilkan laporan sesi di docs/.

## Branching dan commit

Nama branch menjelaskan fungsi bisnis, tanpa nama alat; contoh feature/etl-database-postgresql. Komentar/pesan commit Indonesia. PR menuju branch produksi yang disetujui operator; CI dan review wajib sebelum merge. Jangan memasukkan dataset, source, bukti, arsip, database atau sandi ke commit.

## Alur menambah fitur

1. Pahami invariant AGENTS dan model/API aktif; baca ../../WORKFLOW.md, gunakan mode × scope PLAYBOOKS.
2. Untuk schema, model → Alembic (review batch SQLite/constraint PostgreSQL) → repository → service → schema/route tipis.
3. Buat tes perilaku dan kontrak yang bermakna; frontend memakai api/endpoints.js, routing lib/rute.js.
4. Tambahkan kasus batas pada katalog dan tes @pytest.mark.kasus bila menambah kasus domain.
5. Jalankan pemeriksaan sesuai scope, dokumentasikan kontrak/prosedur dan serahkan perubahan konkret untuk review.

## Konvensi kode

Backend from __future__ import annotations, SQLAlchemy Mapped, fungsi Indonesia pada modul baru, snake_case schema, enum SCREAMING_SNAKE_CASE dari models/enums.py. Komentar menjelaskan alasan. Frontend komponen fungsi JavaScript, tanpa class dan tanpa fetch pada halaman. Arah lapisan mengikuti [arsitektur](architecture.md); token/font/gaya aktual mengikuti [DESIGN](../DESIGN.md).

## Testing

Unit menguji service murni, keamanan dan arsitektur; API memakai fixture sendiri, tidak membutuhkan sumber kantor; integrasi menguji repository/migrasi/transaksi; ETL sumber nyata dapat skip jika berkas tidak ada. tests/skenario memakai DB segar per tes dan Aktor. [Katalog](pengujian/katalog-kasus-batas.md) dan tests/unit/test_katalog_kasus.py harus cocok dua arah.

Tes komponen frontend menyatakan jsdom per berkas (`/* @vitest-environment jsdom */`). Untuk komponen Radix (Select/Popover/Dialog/Sheet/cmdk), impor `frontend/src/test-utils/radix.js`: ia memasang polyfill jsdom dan menyediakan helper `tekan` yang menunggu dua putaran makrotugas — Radix menunda navigasi fokus Select dan pemulihan fokus FocusScope ke `setTimeout(0)`, sehingga asersi fokus satu putaran saja menjadi intermiten.

CI .github/workflows/ci.yml menjalankan Ruff/format/mypy, upgrade head/downgrade base PostgreSQL 16, pytest coverage minimal 80%, bun frozen install/run format:check/lint/typecheck/test:coverage/build (Node dari `.node-version`), pip-audit dan zizmor. Jumlah tes/cakupan laporan lama adalah historis; tidak menjadi bukti checkout saat ini. Docs-only diverifikasi lewat diff, heading, link dan source, tanpa klaim suite aplikasi sudah dijalankan.

E2E browser (termasuk axe dan cek tata letak) berjalan di job CI `e2e` pada setiap PR; [prosedur lokal](pengujian/e2e-lokal.md) menjalankan Chromium headless terisolasi secara bawaan. CDP ke Chrome pengguna hanya opt-in eksplisit lewat `SEBATIK_E2E_CDP`.

Akun uji seragam (`admin`, `verifikator`, `operator`, `operator2`, `nonaktif`, `tanpaunit`; sandi `Test1234!`) didefinisikan di backend/app/akun_uji.py dan dipakai benih skenario serta E2E. `python -m backend.app.cli seed-dev` menanamnya di basis data dev lokal (`sebatik`, `*_dev`, `*_test`) dan ditolak di produksi; tambah `--timpa` sekali bila `admin` sudah dibuat `cli seed`. [UAT](pengujian/skenario-operasional.md) mempertahankan skenario peran/API/UI.

## Debugging

- no such column: pastikan URL DB/schema benar; DB lama bukan schema aplikasi baru. Periksa Alembic lalu gunakan pemindahan legacy, bukan create_all saat import.
- 401: api/client.js menyegarkan sekali lalu mengulang; jangan menambah retry halaman. Logout harus keluarSesi.
- 403 setelah login seed: ganti sandi awal; akun juga harus aktif dan sesuai peran/wilayah.
- BELUM_ADA_DATA: cek realisasi, target tahun sama, arah terverifikasi; ini dapat menjadi kondisi data yang benar.
- Import/dependensi rusak: gunakan environment utuh requirements-dev.txt; .runtime-packages bukan pengganti environment.

## Kontribusi

PR memuat alasan, kontrak, manifest/checksum untuk dataset tanpa data privat, bukti verifikasi, deployment/rollback dan batas yang belum diuji. Review perubahan melalui annotator sesuai workspace, selesaikan request_changes/reject. Skill routing lokal dipelihara manual berdasarkan folder nyata, bukan skill-sync global. [AGENTS](../AGENTS.md).
