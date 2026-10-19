import { PETA_KALTARA } from "./petaKaltara";

/* Ilustrasi pita judul: kontur lima kabupaten/kota Kalimantan Utara di atas
   kisi titik dan lingkar konsentris. Sengaja tanpa grafik atau angka karangan
   — di portal statistik bentuk yang mirip data akan terbaca sebagai data.
   Titik hanya menandai letak wilayah; garis putus menghubungkannya ke
   Bulungan, tempat ibu kota provinsi (Tanjung Selor). */
const PUSAT = "65.01";

export function IlustrasiKaltara() {
  const { lebar, tinggi, wilayah } = PETA_KALTARA;
  const pusat = wilayah.find((w) => w.kode === PUSAT);
  return (
    <svg
      className="bx-hero-art"
      viewBox={`-40 -40 ${lebar + 80} ${tinggi + 80}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern
          id="bx-titik"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1.4" />
        </pattern>
        <radialGradient id="bx-sinar" cx="0.55" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#5cc0ef" stopOpacity="0.45" />
          <stop offset="1" stopColor="#5cc0ef" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect
        className="bx-art-titik"
        x="-40"
        y="-40"
        width={lebar + 80}
        height={tinggi + 80}
        fill="url(#bx-titik)"
      />
      <circle cx={pusat.cx} cy={pusat.cy} r="230" fill="url(#bx-sinar)" />
      {[90, 160, 230].map((r) => (
        <circle
          key={r}
          className="bx-art-lingkar"
          cx={pusat.cx}
          cy={pusat.cy}
          r={r}
        />
      ))}
      <g className="bx-art-peta">
        {wilayah.map((w, i) => (
          <path
            key={w.kode}
            d={w.d}
            className={w.kode === PUSAT ? "is-pusat" : undefined}
            style={{ "--i": i }}
          />
        ))}
      </g>
      <g className="bx-art-jalur">
        {wilayah
          .filter((w) => w.kode !== PUSAT)
          .map((w) => (
            <path
              key={w.kode}
              d={`M${w.cx} ${w.cy}Q${(w.cx + pusat.cx) / 2} ${Math.min(w.cy, pusat.cy) - 40} ${pusat.cx} ${pusat.cy}`}
              pathLength="1"
            />
          ))}
      </g>
      <g className="bx-art-titik-wilayah">
        {wilayah.map((w) => (
          <g
            key={w.kode}
            className={w.kode === PUSAT ? "is-pusat" : undefined}
            transform={`translate(${w.cx} ${w.cy})`}
          >
            <circle r={w.kode === PUSAT ? 14 : 10} className="bx-art-halo" />
            <circle r={w.kode === PUSAT ? 6 : 4.5} />
          </g>
        ))}
      </g>
    </svg>
  );
}
