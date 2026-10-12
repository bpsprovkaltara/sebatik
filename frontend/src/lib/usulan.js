/* Aturan kecil seputar usulan nilai yang dipakai halaman admin, dipisahkan
   supaya dapat diuji tanpa merender formulir. */

/* Nilai target tidak punya periode; indikator tahunan juga tidak. Untuk
   indikator berkala, periode kosong akan terbaca server sebagai nilai tahunan
   — kirimannya harus ditahan lebih dulu di sini. */
export const periodeBelumDipilih = ({ jenis, pilihanPeriode, periode }) =>
  jenis !== "target" && (pilihanPeriode || []).length > 0 && !periode;
