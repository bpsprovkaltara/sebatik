import { AuroraField, BatikLayer, WaveDivider, WaveEdge } from "../../Brand";
import { SiteFooter } from "../../components/layout/SiteFooter";
import { Topbar } from "../../components/layout/Topbar";
import { usePageTitle } from "../../hooks/usePageTitle";

export function Shell({ active, title, subtitle, bare = false, children }) {
  usePageTitle(title);

  if (bare)
    return (
      <div className="app">
        <div className="shell">
          <Topbar active={active} />
          <main className="bare-main">{children}</main>
        </div>
        <SiteFooter />
      </div>
    );

  return (
    <div className="app">
      <div className="shell">
        <Topbar active={active} />
        <header className="hero">
          <AuroraField />
          <BatikLayer opacity={0.09} drift />
          {/* Judul halaman tampil sebagai heading terlihat dan subtitle
            sebagai paragraf — sebelumnya judul hanya hidup di tab peramban
            sedangkan subtitle menjadi h1, sehingga nama halaman tidak pernah
            terbaca di halamannya sendiri. `key` membuat judul terpasang ulang
            tiap kali halaman berganti agar animasi masuknya berjalan lagi,
            sementara aurora dan batik di belakangnya tidak ikut tereset
            karena berada di luar simpul ini. */}
          <div className="hero-head" key={title}>
            <h1 className="hero-title">{title}</h1>
            {subtitle && <p className="hero-sub">{subtitle}</p>}
          </div>
          <WaveEdge />
        </header>
        {/* Jeda berjalan antara pita kepala dan isi halaman, sama seperti yang
          memisahkan bagian-bagian di beranda — supaya kedua jenis halaman
          memakai bahasa peralihan yang sama. */}
        <WaveDivider tone="soft" />
        <main>{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}
