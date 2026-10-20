import { CHART_LIGHT } from "./tokens";

/* Semua grafik memakai palet terang portal. */
export function chartTheme() {
  return {
    ...CHART_LIGHT,
    tooltip: {
      background: CHART_LIGHT.surface,
      border: `1px solid ${CHART_LIGHT.grid}`,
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
