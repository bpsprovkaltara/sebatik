import { DeltaPill } from "./DeltaPill";
import { SkeletonCard } from "./SkeletonCard";
import { CardRail } from "../../components/home/CardRail";
import {
  keteranganKartu,
  stripUnit,
  teksPerbandingan,
  valueLabel,
  valueParts,
  valueTone,
} from "../../lib/format";
import { RUTE, ke } from "../../lib/rute";

export function MacroCards({ items, loading }) {
  return (
    <CardRail count={items.length}>
      {items.map((x, i) => {
        const up = x.arah_perubahan === "NAIK",
          down = x.arah_perubahan === "TURUN";
        /* Satuan ringkas menempel pada angka; satuan lengkap dan periode rilis
         ada di baris keterangan di bawahnya. Judul dilepas dari ekor
         satuan/periode supaya tidak mengulang keduanya. */
        const nilai = valueParts(x.nilai, x.nilai_teks, x.satuan);
        return (
          <a
            className="macro-card"
            href={ke(
              `${RUTE.indikator}?indikator=${encodeURIComponent(x.id_indikator)}`,
            )}
            aria-label={`Buka indikator ${x.nama_indikator}`}
            key={x.id_indikator}
            style={{ "--tone": `var(--series-${(i % 6) + 1})`, "--i": i }}
          >
            <div className="macro-head">
              <span>{stripUnit(x.nama_indikator)}</span>
              <i>{x.kode_indikator}</i>
            </div>
            <small className="macro-target">
              Target {x.tahun}:{" "}
              <b>{valueLabel(x.target, x.target_teks, x.satuan)}</b>
            </small>
            <div className={`macro-value${valueTone(x.nilai)}`}>
              {nilai.number}
              {nilai.unit && (
                <span
                  className={`macro-unit${nilai.unit === "%" ? " is-symbol" : ""}`}
                >
                  {nilai.unit === "%" ? nilai.unit : ` ${nilai.unit}`}
                </span>
              )}
            </div>
            {/* Satuan lengkap dan periode rilis dibaca sebagai satu baris keterangan
            tepat di bawah angkanya — "Satuan: Persen · Agustus 2025". */}
            <small className="macro-period">{keteranganKartu(x)}</small>
            <div className="macro-change">
              <DeltaPill direction={up ? "up" : down ? "down" : "flat"}>
                {teksPerbandingan(x)}
              </DeltaPill>
            </div>
          </a>
        );
      })}
      {loading && [0, 1, 2, 3, 4].map((i) => <SkeletonCard key={i} />)}
    </CardRail>
  );
}
