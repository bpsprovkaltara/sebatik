# AGENTS.md — SEBATIK

Panduan agent mana pun dan developer.

## Identitas proyek

Dasbor pemantauan ketersediaan/capaian data indikator ISV–IUP BPS Provinsi Kalimantan Utara. Backend FastAPI/SQLAlchemy/Alembic, frontend React/Vite/Tailwind/Recharts JavaScript, ETL workbook/PDF data-driven.

## Stack

Stack dan versi: [arsitektur](docs/architecture.md).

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
bun run lint
bun run test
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

Lapisan dan arah dependency: [arsitektur](docs/architecture.md). `routers → services → repositories → models`, tanpa arah balik.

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

Jika `../../WORKFLOW.md` ada, repo ini berada di workspace pemilik: baca dan ikuti aturan workspace yang relevan sebagai tambahan. Jika tidak ada, instruksi dalam repo ini sudah cukup; ketiadaan dokumen atau tool workspace bukan penghalang untuk mengembangkan proyek.

Invariant, keamanan, dan verifikasi di file ini tetap berlaku di kedua
lingkungan. Jika aturan tambahan bertentangan dengan aturan repo, jelaskan
konfliknya. Jangan melemahkan invariant, keamanan, atau verifikasi. Jangan
menimpa working tree orang lain. Ikuti struktur heading yang sudah ada di tiap
dokumen. Artefak sesi tidak di-commit.

Seri tiket redesign UI/UX berjalan dari `.scratch/sebatik-ui-ux/issues/NN-*.md` (gitignored) dengan rencana induk `SEBATIK_UI_UX_PLAN.md` selevel; sebutan "(tiket NN)" pada commit merujuk ke berkas itu, kerja blockers-first.

Cari konteks sebelum edit; bila indeks `.codegraph/` ada, pakai untuk mencari simbol, jika tidak ada pakai pencarian teks. Komentar dan commit Indonesia, alasan lebih berguna daripada pengulangan kode. Backend `from __future__ import annotations`, Mapped, fungsi Indonesia pada modul baru; tabel/kolom snake_case dan enum `models/enums.py`. Frontend fungsi tanpa class, halaman memakai `api/endpoints.js`.

Browser E2E lokal memakai Chromium headless dengan profil terisolasi (`python -m pytest tests/e2e`); instruksi di `docs/pengujian/e2e-lokal.md`. Akses Chrome pengguna lewat extension/CDP hanya bila diminta eksplisit. Reviu independen sebelum serah terima; di herdr lewat annotator dan tangani `request_changes`/`reject`.

## Verifikasi

| Perubahan | Minimum |
|---|---|
| Dokumentasi | git diff --check, heading standar, link/anchor/symlink, klaim terhadap source; arsip byte-identik |
| Backend/service/API | Tes unit/domain terkait, kontrak API/OpenAPI, Ruff/format/mypy |
| Schema/loader | Migrasi naik/turun di SQLite dan PostgreSQL, constraint/sequence, rollback, provenans dan protected values |
| Frontend | bun run lint/test/build sesuai scope, rute/tema/label/fokus dan alur peran |
| Kasus batas | Tambah katalog + @pytest.mark.kasus, test_katalog_kasus cocok dua arah |

tests/skenario memakai Aktor/DB segar. API fixture sendiri agar tidak membutuhkan data kantor; tes sumber nyata dapat skip bila source hilang. CI coverage minimal 80%, PostgreSQL 16, lint/type/format/backend/frontend, audit dependensi/workflow. Jumlah 760 tes/cakupan 88.57% adalah laporan historis, bukan klaim checkout atau verifikasi saat ini. E2E (kecuali regresi visual) di job CI `e2e`; trace kegagalan diunggah sebagai artefak.

## Definition of Done

Scope dipenuhi, invariant/peran/kontrak dijaga, verifikasi relevan terbaru tercatat dengan batasnya, dokumen/tautan benar, tidak ada data/rahasia/artefak sesi masuk Git, WIP lain utuh, feedback review diselesaikan. Commit/push/deploy/muat DB hanya bila pengguna memberi izin tindakan itu.

## Rujukan

[README](README.md); [PRODUCT](PRODUCT.md); [DESIGN](DESIGN.md); [arsitektur](docs/architecture.md); [API](docs/api.md); [database](docs/database.md); [operasional](docs/operations.md); [pengembangan](docs/development.md); [ETL](docs/etl.md); [testing](docs/testing.md); [`docs/pengujian/`](docs/pengujian/); [aturan analisis](docs/aturan-analisis.md); [kamus data](docs/kamus-data.md); [keterbatasan](docs/keterbatasan.md); [panduan pengguna](docs/panduan-pengguna.md); [paparan 1 halaman](docs/paparan-1-halaman.md). Sumber utama: `config.py`, `models/`, `alembic/versions/`, routers/schemas/services/repositories, `cli.py`, `workbook.yaml`, `package.json`/`bun.lock`, Docker/Compose dan CI.

## Skills

<!-- SKILL-ROUTING:START -->
Skill lokal repo: `fastapi` di root `.claude/skills/` dan `impeccable` (salinan lokal) di `frontend/.claude/skills/`; `api-design`, `backend-patterns`, dan `vercel-react-best-practices` global bila terpasang. Impeccable global dipakai untuk PRODUCT/DESIGN root.

| Skill | Pemakaian |
|---|---|
| api-design | REST: resource, status code, pagination/filter/versioning |
| backend-patterns | Backend dan query |
| fastapi | Pydantic/dependency/streaming/serve frontend |
| verify-sebatik | Buktikan alur UI dan efek DB uji melalui Chromium headless |

Sesi yang dibuka dari `frontend/` tetap melihat skill root; harness yang menelusuri parent juga melihat skill root — cek discovery harness aktif, jangan menganggap semua harness memuat otomatis. CLAUDE.md tetap symlink AGENTS.md.
<!-- SKILL-ROUTING:END -->
