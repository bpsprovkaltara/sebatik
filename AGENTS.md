# AGENTS.md — SEBATIK

Panduan agent mana pun dan developer; berlaku bersama ../../WORKFLOW.md.

## Identitas proyek

Dasbor pemantauan ketersediaan/capaian data indikator ISV–IUP BPS Provinsi Kalimantan Utara. Backend FastAPI/SQLAlchemy/Alembic, frontend React/Vite/Tailwind/Recharts JavaScript, ETL workbook/PDF data-driven.

## Stack

| Teknologi | Sumber/versi |
|---|---|
| Python | pyproject >=3.11, .python-version 3.12 |
| FastAPI / SQLAlchemy / Alembic | requirements.txt >=0.115,<1 / >=2.0,<3 / >=1.13,<2; constraints, bukan resolved lock |
| PostgreSQL / SQLite | Compose/CI PostgreSQL 16; SQLite pemasangan tunggal |
| React / Vite / Router / Recharts / Tailwind | bun.lock 19.2.8 / 8.2.2 / 7.18.2 / 3.10.1 / 3.4.19 |
| Bun / Node / Vitest / ESLint | Bun 1.3.14 (packageManager); Node 24 (`.node-version` root) untuk vitest/jsdom; lock Vitest 4.1.11/ESLint 10.8.1; pnpm/npm ditolak preinstall |

## Perintah

Dari root kecuali frontend:

```sh
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini downgrade -1
python -m backend.app.cli seed --tampilkan-sandi
python -m backend.app.cli seed-dev
python -m backend.app.cli seed-indikator
python -m backend.app.cli periksa
python -m backend.app.cli perbarui-klasifikasi
python -m backend.app.cli perbarui-periode-satuan
python -m backend.app.cli perbarui-kelompok-makro
python -m scripts.perbarui_rumus_latex
python scripts/migrasi_ke_skema_target.py --periksa
python scripts/migrasi_ke_skema_target.py --jalankan
python -m pytest
python -m pytest --cov=backend/app --cov=src --cov-fail-under=80
ruff check .
ruff format --check .
mypy backend src
cd frontend
bun dev
bun run check
bun run test:coverage
bun run build
bun run format:check
```

Windows pemasangan: .\pasang-sebatik.ps1 lalu .\jalankan-sebatik.ps1. macOS peluncur bash run-dev-mac.sh memerlukan environment siap. Migrasi/downgrade/seed/pemindahan/ETL bukan pemeriksaan read-only: jalankan hanya sesuai scope yang diizinkan.

ETL source harus mengarahkan keluaran lokal, tidak menulis laporan docs/01–03:

```sh
mkdir -p tmp/etl
python -m src.etl.audit data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --output tmp/etl/audit.md
python -m src.etl.pipeline data/raw/ISV-IUP_Provinsi_Kalimantan_Utara.xlsx --db tmp/etl/staging.db --report tmp/etl/pipeline.md
python -m src.etl.metadata_pdf data/raw/BUKU_1_RPJPN_RPJPD_2025-2045.pdf --db tmp/etl/staging.db --mapping tmp/etl/pemetaan.csv --report tmp/etl/metadata.md --alignment tmp/etl/penyelarasan.txt
```

Pipeline legacy membangun ulang staging; jangan memakai DB aplikasi sebagai tujuan. Dataset master melalui scripts.kelola_database, [ETL](docs/etl.md). OpenAPI /api/docs dan /api/openapi.json.

## Sumber kebenaran

Working tree termasuk WIP → manifest/lock, model/migrasi/router/service/config/CI → tes kontrak → dokumen durabel. Jangan menganggap rencana/laporan arsip sebagai perilaku saat ini atau versi requirements sebagai hasil resolusi. .env.example memberi nama variabel; isi .env privat tidak dibaca/output. Data kantor bukan fixture publik.

## Struktur / Lapisan

`routers → services → repositories → models`, tanpa arah balik. main.py hanya merakit aplikasi, Settings satu sumber konfigurasi; schema per domain mendefinisikan response_model. Repository menyimpan query, service bisnis/muatan, router HTTP tipis. Konvensi/tes arsitektur di [arsitektur](docs/architecture.md); loader ETL/CLI punya transaksi sendiri tanpa melemahkan router.

Backend app, alembic; src/etl config/extract/transform/load/pipeline/audit/metadata; frontend src api/pages/components/context/hooks/lib/ui/tokens/Brand/styles. App.jsx routing saja, HashRouter dan lib/rute.js sumber rute. scripts/tools untuk operasi/transformasi; tests unit/api/integrasi/skenario/e2e/etl. Tidak ada folder plans/docs-refactoring aktif; artefak sesi di arsip workspace dan ignored.

## Invariant dan alur

- Aplikasi memakai 86 master ID tiga digit, berbeda daftar legacy dua digit. Jangan gabungkan daftar berdasarkan ID/nama tanpa pemetaan tervalidasi.
- Satu nilai_indikator untuk provinsi/wilayah, tahunan/periodik. wilayah_kode selalu terisi, 65 untuk provinsi; periode NULL tahunan, 1..N sesuai SEMESTERAN/TRIWULANAN/BULANAN. Label diturunkan service dari periodisitas/bulan_rilis, tidak disimpan.
- Dua indeks unik parsial tahunan dan periodik wajib; UNIQUE dengan periode NULL membiarkan duplikat. Numeric menjaga presisi DB, kontrak JSON tetap angka.
- Operator mengirim realisasi/target wilayahnya dengan bukti. MENUNGGU_VERIFIKASI → hanya VERIFIKATOR wilayah 65 memutus → DISETUJUI/DITOLAK. Tidak memutus usulan sendiri. ADMIN dapat mengusulkan/memantau, bukan memutus usulan melalui endpoint saat ini.
- Satu keputusan usulan tunggal menulis satu fakta dalam transaksi status/audit. Penolakan tidak mengubah publik. Massal Pemenuhan Data khusus kab/kota, satu berkas/satu keputusan; operator provinsi memakai usulan tunggal.
- Upload master admin .xlsx → arsip/checksum → validasi/diff → persetujuan atomik. Fakta ber-usulan_id tidak ditimpa walau nilainya sama; provenans dilindungi. Nilai identik dilewati agar waktu pembaruan/jumlah dimuat jujur.
- Satuan/periodisitas/bulan_rilis dari atribut_indikator.yaml hanya mengisi kolom kosong; NULL setelah pilihan admin tidak dianggap perlu overwrite. Backfill periode setelah revisi 0005.
- Klasifikasi sasaran_visi/misi_agenda/arah_ie/indikator_induk diturunkan transform/klasifikasi.py, bukan dua pemanggil scripts/ekspor_seed_indikator.py dan src/etl/database.py.
- ETL data-driven: posisi sheet/kolom/tahun di workbook.yaml. Join workbook master lewat Kategori/Kode Indikator, bukan ID Indikator.
- Kekosongan bukan nol. Capaian memerlukan arah terverifikasi, realisasi/target tahun sama; tanpa itu BELUM_ADA_DATA. Seed tidak menetapkan arah; heuristik legacy terverifikasi=0.
- Pearson n < 4 disembunyikan; nonkausal dan disclaimer linear tetap. Snapshot tidak mengarang riwayat sebelum pencatatan. [Formula lengkap](docs/aturan-analisis.md).
- Tidak ada migrasi/seed saat import; schema hanya Alembic. Perubahan kontrak harus beserta tes/alasan.
- Rute hash lama tetap redirect; jangan membuat link baru #capaian tanpa slash.

## Keamanan

Data raw, DB, dataset, bukti, arsip, backup dan .env tidak masuk commit; nama PIC hanya penugasan_pic privat dan tidak pada API/ekspor publik. Password Argon2, tidak polos/direspons/log. Validasi ekstensi/MIME/signature/ukuran berkas tidak boleh dilemahkan. Peran/wilayah dan akses objek ditegakkan server, bukan UI saja.

Token akses Bearer 2 jam, refresh cookie httpOnly 24 jam pada /api/v1/auth, SameSite strict/secure produksi. api/client.js menyegarkan sekali pada 401; halaman tidak membuat retry sendiri. Logout keluarSesi menghapus cookie. Rotasi secret_keys menerima lama, token baru ditandatangani secret_key aktif. Rahasia produksi acak minimal 32 karakter. Jangan mempercayai X-Forwarded-For dari sumber tak dibatasi. Pembatas login masih memori proses, bukan multi-instans.

## Cara kerja

Baca ../../WORKFLOW.md terlebih dahulu dan PLAYBOOKS.md sesuai mode × scope; primary Superpowers, Matt manual-only. Ikuti ../../WORKFLOW.md → Kerja paralel: claim ownership sebelum edit, hormati WIP, tidak dua writer satu checkout. Dokumentasi mengikuti ../../DOCS-STANDARD.md; laporan/plans/.impeccable lokal ignored, bukan dokumen durabel aktif.

Seri tiket redesign UI/UX berjalan dari `.scratch/sebatik-ui-ux/issues/NN-*.md` (gitignored) dengan rencana induk `SEBATIK_UI_UX_PLAN.md` selevel; sebutan "(tiket NN)" pada commit merujuk ke berkas itu, kerja blockers-first.

Cari konteks sebelum edit; bila .codegraph ada gunakan CodeGraph dengan projectPath sebelum rg. Saat ini tidak ada index; jangan membuat tanpa keputusan pemilik. Gunakan rtk untuk output rutin/context-mode untuk keluaran besar. Komentar dan commit Indonesia, alasan lebih berguna daripada pengulangan kode. Backend from __future__ import annotations, Mapped, fungsi Indonesia pada modul baru; tabel/kolom snake_case dan enum models/enums.py. Frontend fungsi tanpa class, halaman memakai api/endpoints.js.

Browser E2E lokal memakai Chromium headless dengan profil terisolasi secara bawaan (`python -m pytest tests/e2e`); instruksi dan perintahnya di docs/pengujian/e2e-lokal.md. Akses Chrome pengguna lewat extension/CDP hanya bila diminta eksplisit. Satu agent browser pada satu waktu. Saat handoff panggil annotator review_changes dan tangani request_changes/reject.

## Verifikasi

| Perubahan | Minimum |
|---|---|
| Dokumentasi | git diff --check, heading standar, link/anchor/symlink, klaim terhadap source; arsip byte-identik |
| Backend/service/API | Tes unit/domain terkait, kontrak API/OpenAPI, Ruff/format/mypy |
| Schema/loader | Migrasi naik/turun di SQLite dan PostgreSQL, constraint/sequence, rollback, provenans dan protected values |
| Frontend | bun run check/test:coverage/build sesuai scope, rute/tema/label/fokus dan alur peran |
| Kasus batas | Tambah katalog + @pytest.mark.kasus, test_katalog_kasus cocok dua arah |

tests/skenario memakai Aktor/DB segar. API fixture sendiri agar tidak membutuhkan data kantor; tes sumber nyata dapat skip bila source hilang. CI coverage minimal 80%, PostgreSQL 16, lint/type/format/backend/frontend, audit dependensi/workflow. Jumlah 760 tes/cakupan 88.57% adalah laporan historis, bukan klaim checkout atau verifikasi saat ini. E2E (termasuk axe dan tata letak) di job CI `e2e` tanpa rerun; trace kegagalan diunggah sebagai artefak.

## Definition of Done

Scope dipenuhi, invariant/peran/kontrak dijaga, verifikasi relevan terbaru tercatat dengan batasnya, dokumen/tautan benar, tidak ada data/rahasia/artefak sesi masuk Git, WIP lain utuh, feedback review diselesaikan. Commit/push/deploy/muat DB hanya bila pengguna memberi izin tindakan itu.

## Rujukan

[README](README.md) memetakan seluruh dokumen; [PRODUCT](PRODUCT.md), [DESIGN](DESIGN.md), [arsitektur](docs/architecture.md), [API](docs/api.md), [database](docs/database.md), [operasional](docs/operations.md), [pengembangan](docs/development.md), [ETL](docs/etl.md). Sumber utama config.py, models/, alembic/versions/, routers/schemas/services/repositories, cli.py, workbook.yaml, package.json/bun.lock, Docker/Compose dan CI. Refactoring/rencana/laporan historis di ../../00-notes/arsip/sebatik/2026-10-04-standardisasi/.

Dokumen lain di `docs/`:

- [Testing](docs/testing.md) — perintah test, harness E2E, dan fakta testing khusus SEBATIK.
- [`docs/pengujian/`](docs/pengujian/) — panduan E2E lokal, katalog kasus batas, dan skenario operasional.
- [Aturan analisis](docs/aturan-analisis.md) — aturan capaian, kekosongan, dan status indikator beserta sumber kodenya.
- [Kamus data](docs/kamus-data.md) — arti tabel dan kolom schema aplikasi terkini.
- [Keterbatasan](docs/keterbatasan.md) — batas cakupan data dan pemakaian proxy yang perlu diketahui pembaca dasbor.
- [Panduan pengguna](docs/panduan-pengguna.md) — cara memakai dasbor per halaman untuk pengguna akhir.
- [Paparan 1 halaman](docs/paparan-1-halaman.md) — ringkasan masalah dan solusi untuk pemangku kepentingan.

## Skills

<!-- SKILL-ROUTING:START -->
Routing MANUAL sesuai ../../TOOLING.md. Skill lokal repo hanya `fastapi` di root `.claude/skills/` dan `impeccable` (salinan lokal, tidak diklaim sebagai versi global) di `frontend/.claude/skills/`; `api-design`, `backend-patterns`, dan `vercel-react-best-practices` sudah global — dimuat semua harness. Superpowers/metodologi global tidak diduplikasi. Impeccable global dipakai untuk PRODUCT/DESIGN root.

| Skill | Pemakaian |
|---|---|
| api-design | REST: resource, status code, pagination/filter/versioning |
| backend-patterns | Backend dan query |
| fastapi | Pydantic/dependency/streaming/serve frontend |

Sesi yang dibuka dari `frontend/` tetap melihat skill root; harness yang menelusuri parent juga melihat skill root — cek discovery harness aktif, jangan menganggap semua harness memuat otomatis. CLAUDE.md tetap symlink AGENTS.md.
<!-- SKILL-ROUTING:END -->
