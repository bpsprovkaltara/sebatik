import { keDenganQuery } from "../../lib/rute";
import { Button } from "@/components/ui/button";
import { ANALYSIS_LINKS } from "./navigasi";

/* Kunci query satu-satunya yang dibenarkan berpindah antar mode evaluasi.
   Nilainya tetap disaring keDenganQuery (kosong/null/undefined dibuang),
   tetapi kunci asing tidak dibawa sama sekali — konteks halaman pemanggil
   (status muat, halaman tabel, dan sejenisnya) bukan milik mode sebelah. */
const KUNCI_VALID = ["indikator", "tahun", "wilayah_kode"];

export function AnalysisNav({ active, params = {} }) {
  const bawa = Object.fromEntries(
    KUNCI_VALID.filter((kunci) => params[kunci] !== undefined).map((kunci) => [
      kunci,
      params[kunci],
    ]),
  );

  return (
    <nav className="analysis-nav" aria-label="Mode evaluasi">
      {ANALYSIS_LINKS.map(({ jalur, label }) => (
        <Button
          key={jalur}
          asChild
          variant="ghost"
          className="analysis-nav-link"
        >
          <a
            href={keDenganQuery(jalur, bawa)}
            aria-current={active === jalur ? "page" : undefined}
          >
            {label}
          </a>
        </Button>
      ))}
    </nav>
  );
}
