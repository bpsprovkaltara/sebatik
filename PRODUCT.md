# Produk SEBATIK

<!-- impeccable:product-schema 1 -->

## Platform

web. Antarmuka responsif untuk desktop/laptop dan browser seluler; bukan aplikasi native.

## Users

BPS Provinsi Kalimantan Utara dan pengelola indikator pembangunan. OPERATOR memasukkan nilai/bukti wilayah tugas; VERIFIKATOR provinsi menilai usulan; ADMIN mengelola akses/master/upload dan memantau audit. PENGUNJUNG membaca data disetujui tanpa akun. Peran/nama domain mengikuti source, bukan istilah PIC_TIM dari laporan lama.

## Product Purpose

Memantau ketersediaan, metadata dan capaian indikator ISV (Indikator Sasaran Visi) serta IUP (Indikator Utama Pembangunan), agar pengguna dapat menelusuri angka, sumber, target dan mutu datanya. Nama panjang Sistem Evaluasi dan Basis Analitik Terpadu Indikator Kaltara; tagline Beranda Data Kalimantan Utara.

## Operating Context

Master 86 indikator, provinsi 65 dan lima kabupaten/kota. Data berasal dari workbook/JSON terklasifikasi kantor dan metadata Buku 1 RPJPN–RPJPD 2025–2045. Sumber/berkas privat ditransfer melalui penyimpanan internal; publik tidak menerima identitas PIC.

Operator → usulan dengan bukti → keputusan VERIFIKATOR provinsi → nilai publik. Admin melakukan Excel master → pratinjau → persetujuan. Keputusan atomik menjaga angka dan audit selaras; nilai usulan disetujui terlindungi dari unggahan master. SQLite pemasangan tunggal atau PostgreSQL deployment bersama; domain deployment tercatat di README.

## Capabilities and Constraints

Beranda, explorer, capaian, insight, validitas, analitik dan ekspor. Capaian rasio memerlukan arah baik terverifikasi/target tahun sama; kosong bukan nol. Tracker baseline/target berbeda dari rasio capaian. Proxy ditandai, korelasi nonkausal n < 4 disembunyikan, laju linear bukan proyeksi resmi, riwayat hanya sejak pencatatan.

Operator provinsi memakai usulan tunggal; massal Pemenuhan Data hanya kab/kota. Tidak ada UI koreksi arah baik saat ini, tersedia API admin. Akun memakai auth lokal bukan SSO; pembatas login memori per proses. Ketersediaan seri kab/kota bergantung data yang sudah diverifikasi.

## Brand and Voice

Nama mengambil Pulau Sebatik di Nunukan sebagai beranda negeri; motif kawung dan logo Kaltara/dayak/statistik merupakan aset incumbent. Bahasa antarmuka Indonesia; status dan penjelasan data wajib jelas, angka tidak diperindah dengan mengisi kekosongan. Sistem visual aktual didokumentasikan di [DESIGN](DESIGN.md), tidak ditetapkan ulang di sini.

Komitmen arah (2026-10-19, keputusan pemilik): antarmuka mengikuti standar portal statistik pemerintah, dieksekusi lurus. Acuan mutunya SingStat (singstat.gov.sg) dan ONS (ons.gov.uk): data lebih dulu, pencarian menonjol, direktori topik, tampilan bersih dan lega. Hanya tema terang. Biru khas BPS dipertahankan; motif kawung/ombak tidak lagi menjadi bahasa visual.

## Evidence and Open Decisions

Fakta diambil dari README, alur/peran service/router, fixture master, panduan pengguna/keterbatasan, aset Brand dan CSS; pencatatan ini telah disetujui dalam rencana standardisasi dokumentasi. SLA, kontak operasional/pelaporan, metrik keberhasilan terukur: diisi operator — belum ditetapkan.
