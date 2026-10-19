import { RUTE } from "../../lib/rute";
import { roleLabel } from "../../auth";
import {
  Compass,
  Home,
  LogOut,
  ShieldCheck,
  Target,
  UserRound,
} from "lucide-react";

/* Sumber tunggal navigasi utama, dipakai NavigationMenu desktop dan Sheet
   seluler sekaligus. Bentuknya objek {jalur,label,icon,aktif}:

   - `jalur` rute tujuan; `label` dan `icon` untuk kedua permukaan.
   - `aktif` daftar rute yang menyalakan item ini. Evaluasi menyala di
     capaian, insight, dan analitik sekaligus — ketiganya satu keluarga
     tugas evaluasi yang sama, terpisah lewat AnalysisNav di dalamnya,
     sehingga menyalakannya bergantian di bilah atas justru mengaburkan
     bahwa pengguna tidak pernah keluar dari jalur evaluasi.

   Penamaan task-first: item dinamai menurut perbuatan yang dituju
   (Ringkasan/Jelajah/Evaluasi/Mutu data), bukan menurut nama halaman
   teknisnya. */
export const NAV_LINKS = [
  {
    jalur: RUTE.beranda,
    label: "Ringkasan",
    icon: Home,
    aktif: [RUTE.beranda],
  },
  {
    jalur: RUTE.indikator,
    label: "Jelajah",
    icon: Compass,
    aktif: [RUTE.indikator],
  },
  {
    jalur: RUTE.capaian,
    label: "Evaluasi",
    icon: Target,
    aktif: [RUTE.capaian, RUTE.insight, RUTE.analitik],
  },
  {
    jalur: RUTE.validitas,
    label: "Mutu data",
    icon: ShieldCheck,
    aktif: [RUTE.validitas],
  },
];

/* Slot terakhir navigasi mengikuti status masuk.

   Sebelum login labelnya "Ruang kerja", bukan "Masuk": tujuan slot ini adalah
   jalan ke ruang kerja peran, dan halaman masuk hanyalah pintu gerbangnya.
   Menamai pintu menurut tujuannya membuat pengguna baru sekalipun tahu ke
   mana tautan ini membawa.

   Setelah masuk slot ini memuat dua kendali terpisah: jalan kembali ke ruang
   kerja (berlabel peran), dan keluar. Keduanya perbuatan yang berbeda, jadi
   memang tidak sepantasnya berbagi satu tombol; "Keluar" adalah tindakan,
   bukan tujuan — ia tidak pernah aktif. */
export const authNavItems = (token, profile) =>
  token
    ? [
        {
          jalur: RUTE.masuk,
          label: roleLabel(profile?.peran),
          icon: UserRound,
          logout: false,
        },
        { jalur: RUTE.beranda, label: "Keluar", icon: LogOut, logout: true },
      ]
    : [
        {
          jalur: RUTE.masuk,
          label: "Ruang kerja",
          icon: UserRound,
          logout: false,
        },
      ];

/* Tiga mode evaluasi untuk AnalysisNav. Hanya ketiga kunci inilah yang boleh
   dibawa pindah antar mode: indikator, tahun, wilayah_kode. Kunci lain
   (mis. status internal halaman) tidak ada artinya di mode sebelah. */
export const ANALYSIS_LINKS = [
  { jalur: RUTE.capaian, label: "Capaian" },
  { jalur: RUTE.insight, label: "Insight wilayah" },
  { jalur: RUTE.analitik, label: "Analitik lanjutan" },
];
