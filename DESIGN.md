---
name: SEBATIK
description: Beranda Data Kalimantan Utara
colors:
  primary: "#148FCC"
  primary-strong: "#0877B2"
  primary-dark: "#75C7EF"
  background: "#F4F8FC"
  background-dark: "#0D1B26"
  surface: "#FFFFFF"
  surface-dark: "#152835"
  surface-secondary: "#F8FBFE"
  surface-secondary-dark: "#1B3241"
  text: "#263746"
  text-dark: "#F2F8FC"
  line: "#D9E7F0"
  line-dark: "#294658"
  focus: "#1494D3"
  focus-dark: "#75C7EF"
  on-primary: "#FFFFFF"
  on-primary-dark: "#092331"
  available-local: "#C4626B"
  available-local-dark: "#FEBE98"
  available-province: "#DF7F83"
  available-national: "#FEBE98"
  available-national-dark: "#C4626B"
  unavailable: "#FA7472"
  availability-unknown: "#A79C95"
  availability-unknown-dark: "#8B7B73"
  achieved: "#2F855A"
  achieved-dark: "#68D391"
  approaching: "#B7791F"
  approaching-dark: "#F6C453"
  attention: "#C53030"
  attention-dark: "#FC8181"
  no-data: "#76636D"
  no-data-dark: "#947888"
  series-1: "#1494D3"
  series-2: "#F58220"
  series-3: "#22A699"
  series-4: "#A63CC5"
  series-5: "#E34A6F"
  series-6: "#5E7CE2"
  series-1-dark: "#42B8F0"
  series-2-dark: "#FF9B45"
  series-3-dark: "#4CC8BB"
  series-4-dark: "#C66BE1"
  series-5-dark: "#F06B8B"
  series-6-dark: "#8299F0"
typography:
  display:
    fontFamily: "'Yeseva One', Georgia, 'Times New Roman', serif"
  body:
    fontFamily: "'Montserrat Variable', 'Segoe UI', Helvetica, Arial, sans-serif"
    fontSize: ".9375rem"
    lineHeight: 1.6
  numeric:
    fontFamily: "system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
  label:
    fontSize: ".75rem"
    letterSpacing: ".13em"
rounded:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "28px"
  pill: "999px"
spacing:
  one: "4px"
  two: "8px"
  three: "12px"
  four: "16px"
  six: "24px"
  eight: "32px"
  ten: "40px"
  twelve: "48px"
components:
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
    padding: "clamp(18px, 2.2vw, 26px)"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    height: "42px"
    padding: "0 13px"
  icon-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    width: "40px"
    height: "40px"
---

# Sistem desain SEBATIK

## Identitas dan karakter

Karakter incumbent **Ombak Kaltara** tercatat di stylesheet: kanvas sejuk, biru laut untuk identitas, motif kawung pada hero, logo Kalimantan Utara/dayak/statistik. Nama/tagline dan audiens ada di [PRODUCT](PRODUCT.md). Antarmuka mendukung pembacaan angka dan tugas operator pada desktop maupun seluler.

Dokumen ini merekam kode yang ada, tanpa redesign. Panduan lama palet hangat saja, Plus Jakarta Sans/JetBrains Mono dan sidebar tidak lagi sesuai implementasi. Nilai deklarasi CSS/token aktif mengalahkan komentar historis di source; jangan mengubah code agar cocok komentar lama.

## Stack visual

React/Vite, Tailwind 3.4.19 dan stylesheet khusus, Lucide, Recharts, KaTeX. Font Montserrat Variable 5.3.0 dan Yeseva One 5.3.0 diimpor lokal main.jsx; angka memakai sans sistem. Sumber: frontend/src/styles.css, tokens.js, theme.js, ui.jsx, Brand.jsx dan komponen layout/charts/admin/ui.

Logo sumber logo/logo.png; turunan frontend/public/logo-sebatik.png, apple-touch-icon.png, favicon.png. Wadah cakram putih menjaga keterbacaan logo pada dua tema. Foto hero opsional hero-beranda.jpg, fallback gradasi/motif saat gambar tidak ada; HomeHero menentukan perilakunya.

## Token warna

Frontmatter adalah snapshot normatif nilai aktual; sumber perubahan tetap styles.css/tokens.js. Identitas biru, permukaan putih/sejuk, dark biru tua; ketersediaan memakai keluarga mawar/persik yang masih ada di implementasi, capaian hijau/amber/merah dan keadaan kosong netral. Jangan menerapkan larangan seluruh biru/hijau/ungu dari panduan lama.

Pasangan terang/gelap dipilih terpisah. colors available-* memetakan STATUS_COLORS/STATUS_COLORS_DARK; achieved/approaching/attention/no-data memetakan CAPAIAN_COLORS. Trend menggunakan status positif/negatif dan garis nol. Seri kategorikal enam slot tersusun tetap; pengakses seriesColor saat ini memakai modulo enam, sehingga jangan mengklaim kode menolak seri ketujuh. Skala sequential biru enam langkah pada tokens.js untuk peta/heatmap, rasio dijepit 0–1.

**Aturan makna status.** Warna selalu disertai teks/legenda atau posisi terhadap garis nol. Token ketersediaan dan capaian adalah domain berbeda; tidak saling ditukar. Tidak ada klaim seluruh pasangan lolos WCAG tanpa pengukuran aktual.

## Tipografi

Display Yeseva One hanya logotipe SEBATIK pada beranda. Montserrat Variable untuk antarmuka/judul; angka, kode dan tabel memakai font-num dengan tabular-nums sesuai selector. Body memakai token frontmatter; caption .8125rem, teks pendukung .875rem, judul kartu 1.125rem, judul panel 1.375rem. Heading/angka besar memakai clamp sesuai CSS.

Hierarki mengandalkan ruang dan berat huruf; label kecil dipakai untuk label, bukan paragraf. Hindari memaksakan Montserrat pada kolom numerik yang telah memakai font-num. Font dibundel sehingga tidak membutuhkan permintaan font eksternal.

## Layout

Kanvas --page 1440px, gutter clamp(16px,3vw,40px), ritme dasar 4px, topbar 68px. Header beranda terdiri atas identitas/kutipan dan pintu masuk; halaman lain memakai Shell. Navigasi desktop horizontal dan drawer seluler, bukan sidebar panduan lama. Pada 1180px nav desktop disembunyikan/toggle muncul, grid utama dua kolom atau satu sesuai pola; pada 860px grid kartu menjadi satu. Breakpoint khusus 1280/980/560 serta selector komponen tetap mengikuti CSS.

Panel memiliki border tipis, radius lg, padding responsif. Relief melalui tonal surface dan shadow --e1..e4; override terakhir untuk panel/macro-card/vision-card berupa 0 12px 38px rgba(24,68,94,.07). Jangan membaca nilai rule awal tanpa memperhatikan cascade.

## Komponen

- **Panel dan kartu metrik:** permukaan semantik, garis/radius/padding bersama; hover memakai relief tambahan. MacroCards/CardRail/AvailabilityTracker menampilkan data nyata, empty state berbeda dari angka nol.
- **Tombol:** icon-btn 40×40 dengan hover/active, tombol form/admin diatur konteks; aksi persetujuan memakai semantik status, aksi berbahaya memiliki label dan warna danger.
- **Input/SmartSelect:** tinggi bersama 42px, radius sm, border line, fokus line-focus + cincin brand-soft; disabled opacity .55. Konteks panel dapat memakai surface-2. Textarea tinggi otomatis minimal 92px.
- **Navigasi:** Topbar/navigasi.js mengatur link aktif berupa pil gradien; drawer untuk viewport kecil. LoginShell/AdminPage menampilkan panel sesuai peran.
- **Badge/legenda/tooltip:** CapaianBadge, status-badge dan VizLegend tetap berlabel; TooltipCard/theme.js mengikuti tema; jangan memberi nilai palsu untuk mengisi grafik kosong.
- **Metadata/dialog:** MetadataModal menampilkan rumus KaTeX, penanda perlu verifikasi, sumber dan halaman. Modal/admin membutuhkan label/fokus/tutup; pertahankan perilaku komponen.

## Motion

styles.css memakai ease cubic-bezier(.22,1,.36,1), durasi 140/220/340/520/760ms untuk orientasi; theme.js grafik 750ms atau 0 saat reduced-motion. CSS prefers-reduced-motion mematikan animasi/transisi utama. Pertukaran tema menggunakan data-theme-switching sementara 240ms; tema tersimpan di sebatik_theme dan index.html mengatur data-theme sebelum React.

## Aksesibilitas

Fokus terlihat outline 2px line-focus dan offset 2px serta cincin input; status disertai label, tabular-nums membantu pembacaan, reduced motion didukung. SmartSelect/tombol sandi/modal mempunyai kontrak keyboard/ARIA yang perlu dipertahankan dan diuji. Target kepatuhan WCAG formal: diisi operator — belum ditetapkan; dokumen ini tidak menyatakan audit kelulusan. Periksa kontras kedua tema, keyboard dan label saat perubahan UI.

## Anti-referensi

- Jangan kembali menerapkan palet hangat tunggal atau font/sidebar panduan historis terhadap kode incumbent.
- Jangan menyajikan status hanya warna, menyembunyikan disclaimer analitik atau menyulap data kosong menjadi nol.
- Jangan menjadikan warna tema hijau sehingga makna status baik tercampur identitas; stylesheet mencatat pemisahan semantik itu.
- Jangan menduplikasi primitive token ke .impeccable/design.json; sidecar memuat extensions/snippet, root ini satu otoritas dokumentasi token.

## Catatan pemakaian

Sidecar .impeccable/design.json lokal ignored berisi contoh komponen self-contained untuk preview, bukan komponen runtime baru. Refresh dokumentasi dari source ketika token/komponen berubah; jangan mengubah CSS/runtime dalam tugas dokumentasi. [Pengembangan](docs/development.md), [frontend](frontend/README.md).
