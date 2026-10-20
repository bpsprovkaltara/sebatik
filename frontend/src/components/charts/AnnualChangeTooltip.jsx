import { changeNumber, labelPerubahan, valueLabel } from "../../lib/format";

export function AnnualChangeTooltip({ active, payload, unit }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item || item.previousValue === null || item.previousValue === undefined)
    return null;
  const pointChange = item.nilai - item.previousValue;
  const movement =
    pointChange > 0 ? "Naik" : pointChange < 0 ? "Turun" : "Tetap";
  const signedGrowth = `${item.growth > 0 ? "+" : item.growth < 0 ? "−" : ""}${changeNumber.format(Math.abs(item.growth))}%`;
  return (
    <div className="viz-tooltip annual-change-tooltip" role="tooltip">
      <strong>
        {item.tahun} · realisasi {valueLabel(item.nilai, null, unit)}
      </strong>
      <span>
        {movement} {labelPerubahan(pointChange, unit)} dari {item.previousYear}{" "}
        ({valueLabel(item.previousValue, null, unit)})
      </span>
      <span>Perubahan tahunan {signedGrowth}</span>
    </div>
  );
}
