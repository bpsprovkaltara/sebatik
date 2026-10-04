# Arsitektur SEBATIK

## Prinsip

Satu dimensi indikator master, satu tabel fakta nilai, pemisahan HTTP → bisnis → query → ORM. Dataset/usulan melewati validasi dan keputusan eksplisit sebelum publikasi. Tidak ada migrasi saat modul diimpor.

## Tech stack

FastAPI, SQLAlchemy 2, Alembic, SQLite lokal/PostgreSQL 16 Compose/CI; openpyxl/pdfplumber pada zona sumber. React 19.2.8, Vite 8.2.2, Recharts 3.10.1, React Router 7.18.2 HashRouter, Tailwind 3.4.19, KaTeX 0.18.4 dari frontend/pnpm-lock.yaml. Python memakai constraints requirements.txt, bukan resolved lock. [Stack lengkap](../README.md#teknologi).

## System context

```mermaid
flowchart LR
  P[Pengunjung] --> WEB[React SPA]
  O[Operator wilayah] --> WEB
  V[Verifikator provinsi / Admin] --> WEB
  WEB --> API[FastAPI /api/v1]
  API --> DB[(SQLite lokal / PostgreSQL 16)]
  API --> F[Bukti dan arsip dalam volume]
  X[Excel / JSON terklasifikasi] --> ETL[Validasi dataset / pratinjau]
  ETL --> API
  PDF[PDF metadata] --> Z[Zona sumber dan pemeriksaan manual]
  DB --> B[pg_dump / backup SQLite]
```

Cloudflare HTTPS → proxy Coolify → jaringan Docker → aplikasi adalah deployment berdomain yang tercatat. Frontend produksi hasil Vite disajikan FastAPI; Vite dev 5173 mem-proxy /api ke Uvicorn 8000. PDF/SQLite staging tidak menggantikan schema Alembic.

## Struktur dan lapisan

| Path | Tanggung jawab |
|---|---|
| backend/app/main.py | create_app, middleware, handler, router, mount frontend |
| backend/app/config.py | Settings, konfigurasi SEBATIK_* |
| backend/app/routers/, schemas/ | HTTP tipis, response_model Pydantic per domain |
| backend/app/services/ | Bisnis, muatan, Penolakan tanpa FastAPI |
| backend/app/repositories/, models/ | Query ORM, model konsolidasi |
| backend/app/deps.py, security.py, middleware.py | Sesi, profil/peran, JWT/Argon2, header |
| backend/app/cli.py, backend/alembic/ | Seed, pemeriksaan, backfill, migrasi |
| src/etl/ | Extract/transform/load staging, konfigurasi, dataset JSON, metadata |
| frontend/src/ | App.jsx router; api, pages, components, context, hooks, lib, ui, tokens, Brand, styles |
| scripts/, tools/ | Dataset, pemindahan legacy, backup, metadata/rumus, diagram; import klasifikasi |
| tests/ | Unit, API, integrasi, skenario, ETL, E2E manual |

Arah normal `routers → services → repositories → models`. Loader ETL/CLI mengakses session/model/repository untuk transaksi; pengecualian itu tidak melonggarkan router. Halaman memakai api/endpoints.js, tanpa fetch sendiri. Rute dikonsolidasikan di frontend/src/lib/rute.js; redirect hash lama dipertahankan.

## Aliran request

```mermaid
sequenceDiagram
  participant O as Operator wilayah
  participant H as Router/dependency
  participant S as Service
  participant D as Database
  participant V as Verifikator/Admin
  O->>H: Login, ganti sandi, usulan + bukti
  H->>S: Profil aktif dan wilayah tervalidasi
  S->>D: Usulan MENUNGGU_VERIFIKASI + bukti
  V->>H: Keputusan, alasan bila ditolak
  H->>S: Peran dan larangan verifikasi diri
  S->>D: Satu transaksi status + audit + fakta jika setuju
  D-->>S: Commit atau rollback seluruh transaksi
```

Usulan tunggal disetujui memperbarui satu fakta; penolakan tidak mengubah nilai publik. Usulan massal kabupaten/kota tetap satu berkas/satu keputusan; nilainya diparse ulang saat keputusan dan perubahan atomik. Operator provinsi memakai usulan tunggal. Admin upload: Excel → dataset tervalidasi → diff → persetujuan; fakta ber-usulan_id dilindungi bahkan jika angka sama.

## Model keamanan

Peran ADMIN, OPERATOR, VERIFIKATOR, PENGUNJUNG. Operator terbatas wilayahnya; verifikator berwilayah 65 dan tidak boleh memutus usulan sendiri. Pembacaan profil/token terpisah dari otorisasi; akun nonaktif ditolak, kewajiban ganti sandi membatasi akses istimewa.

Token akses Bearer TTL 2 jam disimpan frontend dalam localStorage; refresh 24 jam di cookie httpOnly, SameSite strict, secure produksi, path /api/v1/auth. Klien menyegarkan sekali saat 401; keluarSesi menghapus cookie. Rotasi menerima kunci lama. Pembatas login masih memori per proses, belum terdistribusi.

PIC privat tidak diekspos publik. Bukti/arsip di filesystem ber-checksum; rahasia/data sumber tidak ikut Git. [API](api.md), [operasional](operations.md).

## Integrasi eksternal

Excel/PDF/JSON kantor tidak menjadi dependensi jaringan endpoint. Font dibundel lokal. Coolify/Cloudflare mengelola domain, HTTPS/proxy. Forwarded headers hanya dipercaya bila akses ke aplikasi benar-benar dibatasi pada proxy yang dikendalikan.

## Kontrak lint

tests/unit/test_arsitektur.py menjaga router tanpa select, loop dan dict respons besar (>5 kunci), service tanpa FastAPI, SQL text hanya di repository dengan pengecualian model schema yang diizinkan tes, serta service domain. tests/api/test_kontrak_openapi.py menjaga response_model JSON berupa komponen bernama. Ruff/mypy/ESLint melengkapi [CI](development.md#testing).

## Design decisions

- Daftar ETL dua digit berbeda dari master tiga digit; aplikasi memilih 86 ID master ISV-001/IUP-001. Legacy tetap zona sumber/staging, tidak mengganti DB aplikasi.
- Enam tabel fakta lama menjadi nilai_indikator; provinsi eksplisit 65, dua indeks unik parsial untuk tahunan/periodik.
- Arah baik harus diverifikasi untuk capaian; fixture seed tidak mengisinya.
- Tes kontrak punya fixture sendiri agar tanpa sumber kantor tetap bermakna. CI PostgreSQL sungguhan diperlukan untuk panjang kolom/sequence.
- kode_sdgs berupa Text agar uraian panjang utuh; downgrade dapat gagal bila melebihi batas lama.

Belum ada ADR bernomor di repo. Temuan/rencana lama disimpan identik di arsip workspace; keputusan berlaku dicatat di sini dan [database](database.md).

## Pengecualian

Diagram PNG lama di images/diagram-sistem/ dipertahankan sebagai ilustrasi historis; dibuat sebelum perubahan PostgreSQL/periode. Diagram Mermaid dan schema source di sini/database menjadi rujukan aktual.
