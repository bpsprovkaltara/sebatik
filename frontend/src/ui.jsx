/* ============================================================================
   SEBATIK — Primitif tampilan bersama
   ----------------------------------------------------------------------------
   Helper non-generic (gerak, kepala bagian, teks panjang, status gulir, id
   gradasi) sudah pindah ke module domainnya masing-masing; berkas ini kini
   hanya primitif generik yang menunggu cutover shadcn bertahap.
   ========================================================================== */

import { Inbox } from "lucide-react";

import { Reveal } from "./components/motion/Reveal";
import { SectionHead } from "./components/layout/SectionHead";

/* --- Kerangka panel ------------------------------------------------------- */

export function Panel({
  kicker,
  kickerTone,
  title,
  desc,
  actions,
  headingLevel = 2,
  className = "",
  bleed = false,
  delay = 0,
  observe,
  children,
  ...rest
}) {
  return (
    <Reveal
      as="section"
      delay={delay}
      observe={observe}
      className={`panel${bleed ? " panel-bleed" : ""} ${className}`.trim()}
      {...rest}
    >
      {title && (
        <SectionHead
          kicker={kicker}
          kickerTone={kickerTone}
          title={title}
          desc={desc}
          actions={actions}
          level={headingLevel}
        />
      )}
      {children}
    </Reveal>
  );
}

/* --- Keadaan kosong dan memuat -------------------------------------------- */

export function EmptyState({
  icon: Icon = Inbox,
  title,
  desc,
  compact = false,
}) {
  return (
    <div className={`empty${compact ? " is-compact" : ""}`}>
      <span className="empty-icon">
        <Icon size={compact ? 20 : 26} />
      </span>
      <b>{title}</b>
      {desc && <span>{desc}</span>}
    </div>
  );
}

export function Skeleton({
  height = 16,
  width = "100%",
  radius = 8,
  className = "",
  style,
}) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{ height, width, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  );
}

export function SkeletonCard({ lines = 3, height }) {
  return (
    <div
      className="skeleton-card"
      aria-hidden="true"
      style={height ? { height } : undefined}
    >
      <Skeleton height={38} width={38} radius={12} />
      <Skeleton height={11} width="52%" />
      <Skeleton height={30} width="38%" radius={10} />
      {Array.from({ length: Math.max(0, lines - 2) }).map((_, i) => (
        <Skeleton key={i} height={9} width={i % 2 ? "64%" : "78%"} />
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 280 }) {
  return (
    <div className="chart-skeleton" style={{ height }} aria-hidden="true">
      {[38, 62, 46, 78, 55, 88, 70].map((h, i) => (
        <span key={i} style={{ "--h": `${h}%`, "--i": i }} />
      ))}
    </div>
  );
}

/* --- Legenda ---------------------------------------------------------------
   Untuk >= 2 seri legenda selalu ada, sehingga identitas tidak pernah hanya
   ditanggung warna. */

export function VizLegend({ items, className = "" }) {
  return (
    <ul className={`viz-legend ${className}`.trim()}>
      {items.map((item) => (
        <li key={item.label} title={item.hint || undefined}>
          <i
            style={{ background: item.color }}
            data-shape={item.shape || "block"}
          />
          <span>{item.label}</span>
          {item.value !== undefined && <b>{item.value}</b>}
        </li>
      ))}
    </ul>
  );
}

/* --- Chip & pil ------------------------------------------------------------ */

export function Chip({ tone = "neutral", children, ...rest }) {
  return (
    <span className={`chip chip-${tone}`} {...rest}>
      {children}
    </span>
  );
}

/* Segitiga arah digambar sendiri, bukan dipinjam dari huruf ▲/▼. Glif itu
   menempati kotak em yang sama dengan huruf tetapi tintanya hanya mengisi
   sebagian kecil di tengahnya, sehingga pada ukuran keterangan ia menyusut
   jadi noktah yang arahnya baru terbaca kalau diperhatikan. Bentuk SVG mengisi
   penuh kotaknya dan ukurannya ditulis dalam `em`, jadi ia tumbuh dan menyusut
   bersama tulisan yang mengikutinya. */
const DELTA_SHAPE = {
  up: "M8 1.4 15.2 14H.8Z",
  down: "M8 14.6.8 2h14.4Z",
  flat: "M1.6 6h12.8v4H1.6Z",
};

export function DeltaPill({ direction, children }) {
  const tone =
    direction === "up" ? "up" : direction === "down" ? "down" : "flat";
  return (
    <span className={`delta delta-${tone}`}>
      <svg
        className="delta-glyph"
        viewBox="0 0 16 16"
        aria-hidden="true"
        focusable="false"
      >
        <path d={DELTA_SHAPE[tone]} />
      </svg>
      {children}
    </span>
  );
}
