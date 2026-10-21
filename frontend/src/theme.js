/* Nilai shadcn berupa triplet HSL; SVG dan meta browser butuh warna lengkap. */
export function warnaTema(nama) {
  const nilai = getComputedStyle(document.documentElement)
    .getPropertyValue(nama)
    .trim();
  return `hsl(${nilai || `var(${nama})`})`;
}

export function sinkronkanWarnaBrowser() {
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", warnaTema("--card"));
}

/* Grafik membaca permukaan portal yang sama dengan komponen shadcn. */
export function chartTheme() {
  const surface = warnaTema("--card");
  const grid = warnaTema("--border");
  return {
    surface,
    grid,
    axis: warnaTema("--muted-foreground"),
    baseline: warnaTema("--input"),
    cursor: "color-mix(in srgb, hsl(var(--primary)) 10%, transparent)",
    tooltip: {
      background: surface,
      border: `1px solid ${grid}`,
      borderRadius: 12,
      boxShadow: "0 12px 32px rgba(11,61,92,.14)",
      color: warnaTema("--foreground"),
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
