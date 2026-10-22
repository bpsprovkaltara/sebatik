# SEBATIK

Sistem Evaluasi dan Basis Analitik Terpadu Indikator Kaltara: dasbor pemantauan ketersediaan dan capaian data ISV–IUP untuk BPS Provinsi Kalimantan Utara. Alamat deployment yang tercatat: <https://sebatik.kaltarastats.id>; status layanan dipastikan operator melalui health check.

## Fitur

- Beranda, explorer indikator, capaian, insight, validitas, analitik, ekspor CSV/XLSX dan paket ZIP dari API.
- Master 86 indikator; provinsi `65`, Bulungan `6501`, Malinau `6502`, Nunukan `6503`, Tana Tidung `6504`, Tarakan `6571`.
- Operator mengirim realisasi/target wilayahnya beserta bukti; verifikator/admin memutuskan. Publik membaca nilai disetujui.
- Admin mengelola akun/indikator, mengoreksi arah baik lewat API, serta mengunggah Excel melalui pratinjau dan persetujuan. Fakta dengan `usulan_id` dilindungi dari unggahan massal.
- Kekosongan bukan nol. Capaian memerlukan arah terverifikasi; korelasi disembunyikan untuk `n < 4` dan tidak menyatakan sebab-akibat.

## Teknologi

| Bagian | Versi dan sumber |
|---|---|
| Python | `>=3.11` di pyproject; .python-version dan image memakai 3.12 |
| Backend | FastAPI `>=0.115,<1`, SQLAlchemy `>=2.0,<3`, Alembic `>=1.13,<2`, psycopg `>=3.2,<4`: constraints requirements.txt, bukan versi lock |
| Data | SQLite pemasangan tunggal; PostgreSQL 16 Compose/CI; openpyxl/pdfplumber/rapidfuzz zona sumber |
| Frontend | React 19.2.8, Vite 8.2.2, React Router 7.18.2, Recharts 3.10.1, Tailwind 3.4.19, KaTeX 0.18.4: frontend/bun.lock |
| Tool frontend | Bun 1.3.14 Docker/CI, Node 22 CI (vitest/jsdom); Vitest 4.1.11, ESLint 10.8.1, Prettier 3.9.6 dari lock |

## Mulai cepat

Windows dari root:

```powershell
.\pasang-sebatik.ps1
.\jalankan-sebatik.ps1
```

Pemasang membuat environment, dependensi, build frontend, migrasi dan akun awal; sandi acak ditampilkan satu kali. Simpan melalui kanal aman dan ganti saat login pertama. Buka <http://localhost:8000>; OpenAPI interaktif <http://localhost:8000/api/docs>.

macOS/Linux, siapkan environment dahulu:

```sh
python3 -m venv .venv-sebatik
. .venv-sebatik/bin/activate
python -m pip install -r requirements-dev.txt
cp .env.example .env
mkdir -p data/processed
python -m alembic -c backend/alembic.ini upgrade head
python -m backend.app.cli seed --tampilkan-sandi
python -m backend.app.cli seed-indikator
cd frontend
bun install --frozen-lockfile
cd ..
bash run-dev-mac.sh
```

Isi konfigurasi .env sebelum migrasi. Peluncur memakai .venv-sebatik/bin/python dan bun, menyalakan backend 8000 serta frontend <http://localhost:5173>, lalu menghentikan keduanya dengan Ctrl-C. Detail tool dan instalasi: [pengembangan](docs/development.md).

## Deployment

Compose menyediakan PostgreSQL, migrasi, aplikasi dan backup harian dengan retensi 30 berkas. Docker entrypoint juga menjalankan migrasi dengan retry, seed indikator idempoten, pembaruan kelompok makro dan rumus LaTeX; akun tetap di-seed eksplisit. Prosedur server internal, Coolify/Cloudflare, pemuatan dataset dan rollback: [operasional](docs/operations.md).

## Kontribusi

Baca [AGENTS.md](AGENTS.md) dan [pengembangan](docs/development.md). Perubahan kontrak memerlukan pembaruan tes terkait dan alasan. Distribusikan dataset melalui penyimpanan internal berakses terbatas.

## Keamanan

Jangan commit .env, sandi, database, workbook, PDF sumber, bukti atau arsip unggahan. Nama PIC privat tidak masuk API/ekspor publik. Rahasia produksi minimal 32 karakter. Kontak pelaporan keamanan: diisi operator — belum ditetapkan.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | Aturan agent; CLAUDE adalah symlink |
| [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) | Fakta produk dan sistem visual incumbent |
| [Arsitektur](docs/architecture.md) | Lapisan, alur, keamanan, diagram dan keputusan konsolidasi |
| [API](docs/api.md) | Rute, peran, sesi, validasi, contoh kontrak |
| [Database](docs/database.md) | Entitas, indeks parsial, migrasi 0001–0007, seed dan cutover |
| [Operasional](docs/operations.md) | Deploy, konfigurasi, backup, pemuatan dan insiden |
| [Pengembangan](docs/development.md), [frontend](frontend/README.md) | Setup, command, CI dan konvensi |
| [ETL](docs/etl.md), [aturan analisis](docs/aturan-analisis.md) | Provenans, parser, persetujuan, formula dan interpretasi |
| [Kamus data](docs/kamus-data.md), [keterbatasan](docs/keterbatasan.md) | Istilah dan batas penggunaan |
| [Panduan pengguna](docs/panduan-pengguna.md), [paparan satu halaman](docs/paparan-1-halaman.md) | Pemakaian dan materi ringkas |
| [Skenario operasional](docs/pengujian/skenario-operasional.md) | Kasus UAT per peran, jejak API/UI |
| [Kasus batas](docs/pengujian/katalog-kasus-batas.md), [E2E lokal](docs/pengujian/e2e-lokal.md) | Katalog kasus/tes dan browser manual |

Diagram PNG di docs/images/diagram-sistem/, tangkapan antarmuka di docs/images/. Arsip laporan/rencana sesi dipindahkan ke ../../00-notes/arsip/sebatik/2026-10-04-standardisasi/ dengan struktur asal; hasil tes/ekstraksi di arsip adalah historis.
