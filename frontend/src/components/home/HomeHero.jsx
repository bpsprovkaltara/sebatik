import { AuroraField, BatikLayer, WaveEdge } from "../../Brand";

/* Latar hero sepenuhnya bidang karya sendiri (aurora + batik) — tidak ada
   permintaan foto /hero-beranda.jpg yang ujungnya 404 pada pemasangan tanpa
   aset itu. Nama SEBATIK tetap hidup sebagai logotipe di bilah atas; hero
   memimpin dengan kalimat tugasnya. */
export function HomeHero() {
  return (
    <header className="home-hero">
      <div className="home-hero-veil" aria-hidden="true" />
      <AuroraField />
      <BatikLayer opacity={0.08} drift />

      <div className="home-hero-grid">
        <div className="home-hero-identity">
          <h1 className="home-hero-title">
            Sistem Evaluasi dan Basis Analitik Terpadu Indikator Kaltara
          </h1>
          <p className="home-hero-tagline">Beranda Data Kalimantan Utara</p>
        </div>
      </div>
      <WaveEdge />
    </header>
  );
}
