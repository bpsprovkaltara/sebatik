/* Semua grafik memakai palet terang portal. */
export function chartTheme() {
  return {
    surface: "#FFFFFF",
    grid: "#DCE3EA",
    axis: "#5B6875",
    baseline: "#C3CED8",
    cursor: "rgba(20,143,204,.10)",
    tooltip: {
      background: "#FFFFFF",
      border: "1px solid #DCE3EA",
      borderRadius: 12,
      boxShadow: "0 12px 32px rgba(11,61,92,.14)",
      color: "#17212B",
      fontSize: 12.5,
      fontFamily: '"Helvetica Neue",Helvetica,Arial,sans-serif',
      fontWeight: 500,
      padding: "11px 13px",
      outline: "none",
    },
    /* Durasi animasi mark Recharts — cukup untuk terbaca sebagai gerakan,
       cukup singkat untuk tidak menghambat pembacaan angka. */
    motion: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750,
  };
}
