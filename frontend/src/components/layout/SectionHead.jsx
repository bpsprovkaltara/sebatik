/* ============================================================================
   SEBATIK — Kepala bagian dan label kecilnya
   ----------------------------------------------------------------------------
   Helper non-generic: dipindah dari ui.jsx agar barrel itu tinggal primitif
   generik yang menunggu cutover shadcn. Isi dan perilaku tidak berubah.
   ========================================================================== */

/* Label kecil di atas judul. Bentuknya pil bertitik, bukan huruf kapital yang
   melayang begitu saja: dengan latar setipis ini ia terbaca sebagai penanda
   bagian — sesuatu yang menamai — dan berhenti bersaing dengan judul di
   bawahnya. Titik di depannya ikut menandai kelompok warna nada. */
export function Kicker({ tone, children }) {
  return (
    <span className={`kicker${tone ? ` ${tone}` : ""}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

export function SectionHead({
  kicker,
  kickerTone,
  title,
  desc,
  actions,
  level = 2,
}) {
  const Heading = `h${level}`;
  return (
    <div className="section-head">
      <div className="section-head-text">
        {kicker && <Kicker tone={kickerTone}>{kicker}</Kicker>}
        <Heading>{title}</Heading>
        {desc && <p>{desc}</p>}
      </div>
      {actions && <div className="section-head-actions">{actions}</div>}
    </div>
  );
}
