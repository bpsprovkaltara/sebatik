---
name: SEBATIK
description: Beranda Data Kalimantan Utara
colors:
  primary: "#148FCC"
  primary-strong: "#0A5C8A"
  blue-band: "#0A6699"
  blue-deep: "#0B3D5C"
  blue-tint: "#E8F4FB"
  background: "#F4F6F8"
  surface: "#FFFFFF"
  surface-muted: "#F8FAFC"
  text: "#17212B"
  text-secondary: "#4A5866"
  text-muted: "#5B6875"
  line: "#DCE3EA"
  line-strong: "#C3CED8"
  focus: "#148FCC"
  on-primary: "#FFFFFF"
  achieved: "#2F855A"
  approaching: "#B7791F"
  attention: "#C53030"
  no-data: "#76636D"
typography:
  display:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  numeric:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
rounded:
  sm: "8px"
  md: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "20px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    height: "44px"
    padding: "0 12px"
  button-primary:
    backgroundColor: "{colors.primary-strong}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    height: "44px"
    padding: "0 16px"
---

# Sistem desain SEBATIK

## Overview

SEBATIK adalah portal statistik Kalimantan Utara untuk membaca indikator pembangunan dan menyelesaikan tugas operator, verifikator, serta admin. Arah visualnya bersih dan berorientasi data: pita biru BPS, pencarian jelas, direktori topik, angka yang mudah dipindai, dan permukaan putih dengan garis tipis. Hanya tema terang. [PRODUCT](PRODUCT.md) menjelaskan audiens, peran, dan aturan data.

## Colors

Token aktif lintas rute ada di [portal.css](frontend/src/portal.css); warna seri dan status ada di [tokens.js](frontend/src/tokens.js). Biru menandai identitas, tautan, aksi utama, dan fokus. Abu sejuk membentuk latar serta batas. Warna hijau, kuning, dan merah hanya menyatakan status capaian atau validasi; setiap warna status harus disertai teks. Kekosongan data ditulis “Belum tersedia”, tidak diubah menjadi nol.

Grafik memakai enam warna seri berurutan dari tokens.js. Garis, label sumbu, tooltip, dan tabel penjelas memakai permukaan terang. Korelasi tetap diberi keterangan nonkausal; Pearson disembunyikan jika pasangan tahun kurang dari empat.

## Typography

Antarmuka memakai font sistem, dengan angka tabular agar kolom dan kartu metrik mudah dibandingkan. Judul utama Beranda ditulis langsung dalam Title Case pada JSX: “Data Indikator Pembangunan Kalimantan Utara”. Ukuran judul menggunakan clamp 2,25–3,5rem; judul bagian lebih kecil dan berjarak jelas dari isi. Label formulir terlihat, bukan hanya placeholder.

## Layout

Lebar isi umum maksimum 1200px dengan gutter `clamp(16px, 4vw, 40px)`. Bilah atas 72px. Beranda memakai pita biru, kotak cari, tautan tugas, angka terbaru, dan direktori topik. Rute lain memakai Shell dengan pita judul dan remah roti; Ruang Kerja memakai kepala ringkas. Desktop memakai kisi dan tabel bila sesuai; pada ponsel data panjang beralih ke kartu atau tabel bergulir yang dijelaskan dengan jelas. Tidak ada luapan halaman horizontal pada 320px dan 390px.

## Elevation & Depth

Kartu dibedakan terutama oleh permukaan putih dan border 1px. Bayangan hanya dipakai bila diperlukan untuk fokus atau lapisan yang mengambang, seperti Dialog dan menu Combobox. Bidang biru tidak memakai ornamen ombak atau batik; ilustrasi Beranda adalah kontur wilayah dan titik data yang bersumber dari geometri wilayah.

## Shapes

Radius umum 8px untuk kontrol dan 12px untuk kartu. Badge status boleh berbentuk pil karena memuat label singkat. Tabel memakai garis pemisah halus; tombol dan field utama memiliki tinggi sentuh minimal 44px. Outline fokus 3px biru dengan offset 2px tetap terlihat pada keyboard.

## Components

Shadcn menyediakan Field, Combobox, Card, Table, Dialog, AlertDialog, Sheet, ChartContainer, dan Tooltip. `VizPanel` menyatukan grafik, legenda, dan tabel data; grafik tidak berdiri tanpa teks penjelas. `LatestValueCard` menampilkan nilai, tahun, target tahun sama, dan kondisi kosong. Metadata dan keputusan verifikator memakai Dialog; bukti dibuka di tab baru. Persetujuan meminta pernyataan telah memeriksa data dan bukti, penolakan meminta alasan. Otorisasi peran dan wilayah tetap ditegakkan server.

Halaman non-Beranda dimuat secara bertahap; fallback memuat kerangka Skeleton. Animasi masuk hanya berjalan saat pengguna tidak meminta reduced motion. Kontrol dan status harus tetap dapat dibaca tanpa animasi.

## Do's and Don'ts

- Gunakan label Indonesia yang menyebut tindakan dan keadaan secara jelas.
- Pertahankan provenance, tahun, periode, satuan, dan sumber yang relevan di dekat angka.
- Bedakan nol dari data kosong pada kartu, grafik, tabel, dan dialog.
- Jangan menyimpulkan arah baik atau korelasi sebab-akibat tanpa dasar yang diverifikasi.
- Jangan mengembalikan tema gelap, motif Ombak, SmartSelect, modal custom, atau token dekoratif dari desain lama.

Sumber implementasi: [Beranda](frontend/src/pages/HomePage.jsx), [gaya Beranda](frontend/src/pages/beranda.css), [kerangka](frontend/src/components/layout/Shell.jsx), [Ruang Kerja](frontend/src/pages/AdminPage.jsx), dan [pengembangan](docs/development.md).
