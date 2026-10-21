/* Kerangka grafik mengikuti ruang chart tanpa membuat primitive UI kedua. */
export function ChartSkeleton({ height = 280 }) {
  return (
    <div className="chart-skeleton" style={{ height }} aria-hidden="true">
      {[38, 62, 46, 78, 55, 88, 70].map((h, i) => (
        <span key={i} style={{ "--h": `${h}%`, "--i": i }} />
      ))}
    </div>
  );
}
