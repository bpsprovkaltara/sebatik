# Operasional SEBATIK

## Environment

Development: SQLite, Uvicorn 8000 dan Vite 5173; Windows build frontend dilayani FastAPI. Produksi Compose memakai PostgreSQL 16 dan volume terpisah. Deployment berdomain yang tercatat adalah https://sebatik.kaltarastats.id melalui Coolify/Cloudflare, repo bpsprovkaltara/sebatik branch main. Status deploy aktual/staging/kontak operator: diisi operator — belum ditetapkan.

Port Compose db terikat 127.0.0.1:5434 (POSTGRES_HOST_PORT dapat mengganti); aplikasi 127.0.0.1:8000. Untuk server internal tanpa proxy, binding aplikasi perlu disesuaikan secara eksplisit dan firewall membatasi jaringan kantor; konfigurasi bawaan tidak dapat diakses langsung lewat alamat LAN.

## Environment variables

Settings di backend/app/config.py, contoh .env.example/.env.production.example/.env.coolify.example. Jangan menampilkan .env atau kredensial pada review/log.

| Variabel | Fungsi |
|---|---|
| SEBATIK_ENVIRONMENT | development atau production/produksi; produksi menolak rahasia default/pendek |
| SEBATIK_DATABASE_URL | SQLite atau postgresql+psycopg; postgres/postgresql dinormalisasi; host db dalam Compose, localhost:5434 dari host |
| SEBATIK_SECRET_KEY | Kunci aktif acak minimal 32 karakter; buat dengan openssl rand -hex 32 |
| SEBATIK_SECRET_KEYS | Daftar kunci lama dipisah koma saat rotasi |
| SEBATIK_CORS_ORIGINS | Origin diizinkan, dipisah koma; bawaan localhost/127.0.0.1:5173 |
| SEBATIK_ARCHIVE_DIR / SEBATIK_EVIDENCE_DIR | Arsip/bukti; lokasi bawaan di data/processed |
| SEBATIK_ACCESS_TOKEN_TTL_HOURS / SEBATIK_REFRESH_TOKEN_TTL_HOURS | Default 2 / 24 |
| SEBATIK_KODE_PROVINSI | Default 65; jaga sesuai fixture/model wilayah |
| SEBATIK_MAX_BUKTI_BYTES / SEBATIK_MAX_UNGGAH_BYTES | Default 10 MiB / 30 MiB |
| POSTGRES_PASSWORD / POSTGRES_HOST_PORT | Compose db/backup; port host default 5434 |
| FORWARDED_ALLOW_IPS | Kepercayaan Uvicorn proxy headers; default loopback |

URL sandi PostgreSQL wajib URL-encoded (@→%40, :→%3A, %→%25); tanpa kutip literal/newline pada field UI Coolify. Gunakan host yang dapat dijangkau container, bukan localhost jika DB container lain. FORWARDED_ALLOW_IPS=* hanya bila seluruh jalur masuk dibatasi proxy tepercaya termasuk jaringan Docker; binding localhost saja tidak membuktikan isolasi antarcontainer.

## Build dan image

Dockerfile multi-stage oven/bun:1.3.14-alpine (bun frozen lock/run build) → python:3.12-slim (requirements constraints), membawa backend/src/scripts/frontend/dist dan master rumus LaTeX allowlist. Source mentah/DB tidak dalam image. Volume sebatik_data menampung arsip/bukti, sebatik_pgdata DB, sebatik_backup dump.

Entrypoint memvalidasi URL tanpa sandi, mencoba Alembic upgrade head hingga 10 kali dengan jeda 3 detik, seed-indikator, perbarui-kelompok-makro, perbarui_rumus_latex, lalu exec CMD. Compose migrasi juga menjalankan upgrade head sebagai layanan tersendiri sebelum aplikasi. Akun awal tetap seed eksplisit. Ini berbeda dari import Python, yang tidak memigrasi.

## Deploy procedure

```mermaid
flowchart LR
  R[Review + CI] --> C[Deploy image/Compose]
  C --> M[Alembic head]
  M --> S[Seed indikator / akun awal]
  S --> H[Health + API + UI]
  H --> B[Backup sebelum ETL]
  B --> V[Validasi checksum]
  V --> L[Muat satu transaksi]
  L --> A[Verifikasi dan catat]
```

### Server internal / Compose

Salin .env.production.example ke .env dan isi rahasia/DB. Setelah review/merge, operator server mengambil branch yang disetujui, lalu:

```sh
docker compose build migrasi sebatik
docker compose up -d db
docker compose run --rm migrasi
docker compose up -d sebatik backup
docker compose ps
docker compose run --rm sebatik python -m backend.app.cli seed --tampilkan-sandi
```

Migrasi harus exit 0 sebelum muat dataset. Sandi akun dicetak sekali, dibagikan kanal aman, wajib diganti. Hentikan layanan dengan docker compose down tanpa -v agar volume tetap ada.

### Coolify dan Cloudflare

1. Cloudflare record sebatik ke alamat origin atau tunnel, Proxied; SSL/TLS Full (strict), HTTPS/HSTS. Flexible tidak sesuai cookie secure. IP dinamis dapat memakai cloudflared tanpa membuka port router; arahkan ke proxy origin yang dikonfigurasi operator.
2. Coolify memakai buildpack Dockerfile dari repo/branch di atas, dengan PostgreSQL sebagai resource terpisah (lihat [PostgreSQL yang sudah ada](#postgresql-yang-sudah-ada)). Entrypoint image menjalankan migrasi sebelum aplikasi, dan healthcheck memakai `HEALTHCHECK` di `Dockerfile`. Isi environment dari .env.coolify.example di UI, jangan commit .env.
3. Domain service aplikasi https://sebatik.kaltarastats.id; pastikan sertifikat origin valid. Challenge sertifikat harus mencapai origin; jika memakai DNS-01, simpan API token Cloudflare sebagai secret operator.
4. Deploy, migrasi exit 0 dan aplikasi sehat; seed akun eksplisit. Aturan luar login dapat ditambahkan operator (contoh 10/menit/IP), melengkapi batas aplikasi 5 kegagalan/menit/IP+username.

### PostgreSQL yang sudah ada

Deploy Coolify (buildpack Dockerfile) memakai .env.coolify.example. Varian ini tidak menyediakan db/backup; backup menjadi tanggung jawab instance DB. Buat pengguna/database khusus satu kali pada instance sesuai izin operator. Host dapat server langsung, container satu jaringan atau mesin lain; sesuaikan routing/firewall. CI hanya membuktikan PostgreSQL 16, versi instance lain perlu verifikasi sendiri.

### Penyerahan dan pemuatan dataset

Distribusikan JSON tervalidasi melalui kanal internal; operator tidak mengubah isi sesudah checksum disetujui. Dari proyek server:

```sh
docker compose cp data/processed/sebatik-database.json sebatik:/app/data/processed/sebatik-database.json
docker compose exec sebatik python -m scripts.kelola_database validasi /app/data/processed/sebatik-database.json
docker compose exec backup sh -c 'pg_dump -h db -U sebatik -d sebatik -Fc -f /backup/sebatik-sebelum-etl.dump'
docker compose exec sebatik python -m scripts.kelola_database muat /app/data/processed/sebatik-database.json
```

Catat manifest/checksum/waktu/keputusan dan backup sebelum muat. Loader memakai transaksi; kegagalan rollback seluruh perubahan. UI admin menerima .xlsx melalui pratinjau/persetujuan; [ETL](etl.md). CLI bukan pengganti persetujuan operasional.

## Scheduled tasks

Service backup memakai loop pg_dump setiap 86400 detik; retensi 30 berkas hanya dipangkas setelah dump sukses. Dump ditulis ke `dump-sementara.dump` dan baru dinamai `sebatik-*.dump` setelah `pg_dump` selesai; kegagalan menghapus berkas sementara supaya cadangan 0-byte tidak menjadi dump terbaru. Ini bukan cron terpisah. Instance PostgreSQL eksternal tidak memiliki jadwal backup dalam Compose varian. Replikasi dump keluar host tetap tugas operator; kebijakan offsite: diisi operator — belum ditetapkan.

## Health check dan monitoring

```sh
curl --fail https://sebatik.kaltarastats.id/api/v1/health
curl --fail https://sebatik.kaltarastats.id/api/v1/indikator
curl --fail https://sebatik.kaltarastats.id/api/v1/beranda
docker compose logs --tail=100 sebatik
docker compose exec backup ls -lt /backup
```

Health mengembalikan status ok; periksa total master 86 pada deployment baseline, tahun_tersedia beranda tidak kosong bila dataset mempunyai nilai, tidak ada 500, data UI setelah refresh dan checksum tercatat. Total dapat berbeda jika admin menambah master melalui CRUD; jangan menganggap response health bukti kelengkapan. Uji unggah/bukti menggunakan akun dan data uji yang disetujui; lihat [UAT](pengujian/skenario-operasional.md).

## Backup dan restore

PostgreSQL: pg_dump custom format di volume backup. Uji pg_restore pada DB uji terpisah secara berkala, simpan bukti penerimaan. Backup database tidak mencakup bukti/arsip filesystem; cadangkan volume sebatik_data juga agar referensi bukti tidak putus. Jangan menganggap volume lokal sebagai backup offsite.

SQLite: python scripts/backup_sqlite.py memakai API backup konsisten, --source, --destination, --retention (30), --watch/--interval (86400) opsional. Pastikan source yang benar (tidak salah membuat DB kosong). Simpan DB lama sebelum cutover.

Pemulihan produksi dilakukan operator setelah menghentikan penulis dan service sebatik, serta backup otomatis agar tidak membuat dump saat DB diganti:

```sh
docker compose stop sebatik backup
docker compose exec db dropdb -U sebatik sebatik
docker compose exec db createdb -U sebatik sebatik
docker compose run --rm --no-deps backup pg_restore -h db -U sebatik -d sebatik /backup/sebatik-sebelum-etl.dump
docker compose up -d sebatik backup
```

Langkah dropdb hanya untuk pemulihan yang disetujui dan backup terbukti. Restore harus cocok schema/image; setelahnya periksa health/data/log dan bukti/arsip. Varian DB eksternal memakai runbook instance, bukan command db/backup di atas.

## Rollback

Deploy ulang commit/image lama melalui Coolify untuk rollback aplikasi. Jangan downgrade schema otomatis tanpa backup dan pemeriksaan kompatibilitas; Alembic downgrade -1 tersedia, tetapi revisi 0003 dapat menolak data SDGs panjang. Gagal validasi pascamuat: hentikan penulis, restore backup lengkap, verifikasi kembali, catat penyebab sebelum mencoba ulang.

Cutover SQLite lama → PostgreSQL memakai scripts/migrasi_ke_skema_target.py --periksa lalu --jalankan dalam transaksi; sumber dibuka ro. Arahkan aplikasi kembali ke SQLite sebagai rollback hanya jika penulisan baru PostgreSQL telah direkonsiliasi; tidak tersalin kembali otomatis. [Database](database.md#migration-notes).

## Playbook insiden

| Gejala | Pemeriksaan dan tindakan |
|---|---|
| Container berhenti sebelum server | Log entrypoint: URL/host/encoding rahasia, DB sehat, Alembic; jangan membeberkan sandi |
| 500 no such column | URL/schema mungkin DB legacy; backup, periksa revisi, gunakan pemindahan yang benar |
| Cookie/sesi gagal di domain | HTTPS Full strict, origin/proxy, secure/path cookie; cek akun aktif dan TTL |
| Banyak 429 login satu proxy | Pastikan proxy headers hanya dari sumber tepercaya; memori limit belum dibagi antarinstans |
| Pratinjau 422 / setujui 409 | Format/signature/manifest/checksum atau arsip berubah; perbaiki sumber dan unggah ulang, jangan lewati validasi |
| Capaian kosong | Realisasi/target tahun sama, arah baik terverifikasi, status nilai dan wilayah; kekosongan bukan nol |
| Bukti hilang sesudah redeploy | Mount sebatik_data/konfigurasi evidence_dir, restore filesystem yang sesuai metadata DB |
| Dump tidak terbentuk | Status/log backup, akses DB/ruang volume; jangan hapus dump terakhir sebelum backup baru terbukti |

Prioritas insiden, SLA dan kontak eskalasi: diisi operator — belum ditetapkan.

## Recovery

Seed akun idempoten tidak mereset sandi lama. Admin mereset sandi melalui POST /api/v1/admin/pengguna/{id}/reset-password dan akun wajib mengganti berikutnya. Akun nonaktif diaktifkan lewat PATCH status oleh admin, bukan edit DB langsung. Kehilangan seluruh akses admin memerlukan prosedur operator terkontrol; prosedur pemulihan di luar API: diisi operator — belum ditetapkan.

Rotasi SEBATIK_SECRET_KEY dengan kunci lama di SEBATIK_SECRET_KEYS, lalu hapus setelah seluruh TTL token lama lewat (default refresh 24 jam). Bila TTL diubah, gunakan nilai aktual. Nilai baru selalu ditandatangani kunci aktif. [Keamanan](architecture.md#model-keamanan).
