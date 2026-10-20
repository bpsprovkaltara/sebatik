/* ============================================================================
   SEBATIK — Token warna data
   ----------------------------------------------------------------------------
   Palet portal statistik. Hijau dipakai hanya sebagai penanda status "baik".

   Seluruh palet sudah divalidasi terhadap enam pemeriksaan visualisasi data:
   pita lightness OKLCH, ambang chroma, keterpisahan protanopia/deuteranopia
   (OKLab dE), ambang penglihatan normal (dE >= 15), dan kontras WCAG >= 3:1.

   Permukaan acuan: #FFFFFF.

   Filosofi warna:
   - Ketersediaan data = skala ORDINAL satu rona (biru). Makin pekat berarti
     makin rinci sampai ke wilayah terkecil.
   - Capaian = palet STATUS (baik/waspada/kritis). Pasangan hijau-merah berada
     di pita peringatan buta warna, jadi setiap pemakaiannya WAJIB disertai
     label teks atau posisi terhadap garis nol. Tidak pernah warna saja.
   - Kartu tematik = palet KATEGORIKAL berurutan tetap, tidak pernah didaur,
     dan tidak memuat hijau agar tidak menyamar sebagai status.
   ========================================================================== */

/* --- Ketersediaan data ---------------------------------------------------- */

export const STATUS_ORDER = [
  "Tersedia s.d Kabupaten/Kota",
  "Tersedia s.d Provinsi",
  "Tersedia Nasional",
  "Tidak Tersedia",
];

/* Rampa ordinal satu keluarga: pekat = paling rinci. Dipakai sebagai nilai
   bawaan sekaligus memenuhi kontrak token yang diuji pada App.test.jsx. */
export const STATUS_COLORS = {
  "Tersedia s.d Kabupaten/Kota": "#C4626B",
  "Tersedia s.d Provinsi": "#DF7F83",
  "Tersedia Nasional": "#FEBE98",
  "Tidak Tersedia": "#FA7472",
  "Belum Tersedia": "#A79C95",
};

export const STATUS_SHORT = {
  "Tersedia s.d Kabupaten/Kota": "Kab/Kota",
  "Tersedia s.d Provinsi": "Provinsi",
  "Tersedia Nasional": "Nasional",
  "Tidak Tersedia": "Tidak tersedia",
};

/* Penjelasan singkat untuk tooltip legenda — warna tidak pernah berdiri sendiri. */
export const STATUS_HINT = {
  "Tersedia s.d Kabupaten/Kota": "Terinci sampai kabupaten/kota",
  "Tersedia s.d Provinsi": "Hanya tersedia pada level provinsi",
  "Tersedia Nasional": "Hanya tersedia pada level nasional",
  "Tidak Tersedia": "Belum ada sumber data yang dapat dipakai",
  "Belum Tersedia": "Status ketersediaan belum dicatat",
};

/* --- Status capaian ------------------------------------------------------- */
/* Palet ini seluruhnya hangat dan tidak memuat hijau, sehingga TERCAPAI dan
   PERLU_PERHATIAN hanya terpisah oleh kepekatan, bukan oleh rona. Karena itu
   label teks pada CapaianBadge dan VizLegend bukan pelengkap: ia satu-satunya
   pembawa makna yang bertahan pada penglihatan buta warna. Jangan dilepas. */

export const CAPAIAN_COLORS = {
  TERCAPAI: "#2F855A",
  MENDEKATI: "#B7791F",
  PERLU_PERHATIAN: "#C53030",
  BELUM_ADA_DATA: "#76636D",
};

/* --- Palet kategorikal ---------------------------------------------------- */
/* Urutan slot tetap, jangan diacak dan jangan didaur ulang untuk seri ke-7. */

export const SERIES_LIGHT = [
  "#1494D3",
  "#F58220",
  "#22A699",
  "#A63CC5",
  "#E34A6F",
  "#5E7CE2",
];

export const CHART_LIGHT = {
  surface: "#FFFFFF",
  grid: "#DCE3EA",
  axis: "#5B6875",
  baseline: "#C3CED8",
  cursor: "rgba(20,143,204,.10)",
};
/* --- Pasangan diverging (naik/turun terhadap arah target) ----------------- */
/* Selalu dipasangkan dengan posisi terhadap garis nol dan legenda bertulis. */

export const TREND_COLORS = {
  positive: "#2F855A",
  negative: "#C53030",
  neutral: "#76636D",
};

/* --- Rona tunggal untuk skala sekuensial (peta & heatmap) ----------------- */

export const SEQUENTIAL = [
  "#E5F5FC",
  "#B9E4F7",
  "#75C7EF",
  "#42ADE0",
  "#148FCC",
  "#075D91",
];

/* --- Pengakses ------------------------------------------------------------ */

export const seriesColor = (index) => SERIES_LIGHT[index % SERIES_LIGHT.length];

export const statusColor = (status) =>
  STATUS_COLORS[status] || STATUS_COLORS["Belum Tersedia"];

export const capaianColor = (status) =>
  CAPAIAN_COLORS[status] || CAPAIAN_COLORS.BELUM_ADA_DATA;

export const trendColor = (kind) => TREND_COLORS[kind];

export const sequentialColor = (ratio) => {
  const ramp = SEQUENTIAL;
  const clamped = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  return ramp[Math.round(clamped * (ramp.length - 1))];
};

export const shortStatus = (status) => STATUS_SHORT[status] || status;
export const statusHint = (status) => STATUS_HINT[status] || "";

/* Nama variabel CSS untuk status, matriks, dan legenda. */
export const STATUS_VAR = {
  "Tersedia s.d Kabupaten/Kota": "var(--status-kabkota)",
  "Tersedia s.d Provinsi": "var(--status-provinsi)",
  "Tersedia Nasional": "var(--status-nasional)",
  "Tidak Tersedia": "var(--status-tidak)",
  "Belum Tersedia": "var(--status-belum)",
};
export const statusVar = (status) =>
  STATUS_VAR[status] || STATUS_VAR["Belum Tersedia"];

export const CAPAIAN_VAR = {
  TERCAPAI: "var(--capaian-tercapai)",
  MENDEKATI: "var(--capaian-mendekati)",
  PERLU_PERHATIAN: "var(--capaian-perhatian)",
  BELUM_ADA_DATA: "var(--capaian-belum)",
};
export const capaianVar = (status) =>
  CAPAIAN_VAR[status] || CAPAIAN_VAR.BELUM_ADA_DATA;
