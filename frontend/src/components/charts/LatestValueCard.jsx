import { ArrowDown, ArrowUp } from "lucide-react";

import {
  hasNumber,
  keteranganSatuan,
  labelPerubahan,
  stripUnit,
  tanpaRilisTercatat,
  teksPerbandingan,
  valueLabel,
  valueParts,
} from "../../lib/format";

const periode = (label) =>
  tanpaRilisTercatat(label || "").replace(/^Tahun /, "");

export function LatestValueCard({ item: x, href }) {
  const nilai = valueParts(x.nilai, x.nilai_teks, x.satuan);
  const ada = hasNumber(x.nilai) || Boolean(x.nilai_teks);
  const naik = x.arah_perubahan === "NAIK";
  const turun = x.arah_perubahan === "TURUN";
  const Card = href ? "a" : "article";

  return (
    <Card className="bx-figure" href={href}>
      <span className="bx-figure-name" title={stripUnit(x.nama_indikator)}>
        {stripUnit(x.nama_indikator)}
      </span>
      {ada ? (
        <span className="bx-figure-value">
          {nilai.number}
          {nilai.unit && (
            <span className="bx-figure-unit">
              {nilai.unit === "%" ? "%" : ` ${nilai.unit}`}
            </span>
          )}
        </span>
      ) : (
        <span className="bx-figure-value is-empty">Belum tersedia</span>
      )}
      <span className="bx-figure-meta">
        {[
          Array.isArray(x.kode) ? x.kode.join(" · ") : x.kode,
          !(ada && nilai.unit) && keteranganSatuan(x.satuan),
          x.label_periode && periode(x.label_periode),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
      {ada && (
        <span className="bx-figure-change">
          {naik && <ArrowUp size={16} aria-label="Naik" />}
          {turun && <ArrowDown size={16} aria-label="Turun" />}
          {hasNumber(x.perubahan)
            ? `${labelPerubahan(x.perubahan, x.satuan)} dibanding ${periode(x.pembanding_label) || "tahun sebelumnya"}`
            : teksPerbandingan(x)}
        </span>
      )}
      <span className="bx-figure-target">
        {x.tahun ? `Target ${x.tahun}` : "Target"}:{" "}
        {valueLabel(x.target, x.target_teks, x.satuan)}
      </span>
    </Card>
  );
}
