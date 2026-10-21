import { RUTE, konteksEvaluasi } from "../lib/rute";
import * as endpoints from "../api/endpoints";
import { chartTheme } from "../theme";
import { seriesColor } from "../tokens";
import { TooltipCard } from "../components/charts/TooltipCard";
import { ChartSkeleton } from "../components/charts/ChartSkeleton";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import { CountUp } from "../components/motion/Reveal";
import { Combobox } from "../components/ui/combobox";
import { Activity, AlertTriangle, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { AnnualChangeTooltip } from "../components/charts/AnnualChangeTooltip";
import { Shell } from "../components/layout/Shell";
import { AnalysisNav } from "../components/layout/AnalysisNav";
import { VizPanel } from "../components/charts/VizPanel";
import { LatestValueCard } from "../components/charts/LatestValueCard";
import { PortalNotice } from "../components/layout/PortalNotice";
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "../components/ui/chart";
import { softNumber, valueLabel } from "../lib/format";

export default function CapaianPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialQuery = useRef(new URLSearchParams(location.search));
  const [config, setConfig] = useState({
      indikator: [],
      kelompok: [],
      wilayah: [],
    }),
    [id, setId] = useState(""),
    [group, setGroup] = useState(""),
    [year, setYear] = useState(""),
    [region, setRegion] = useState("65"),
    [detail, setDetail] = useState(null),
    [error, setError] = useState("");
  const ct = chartTheme();

  useEffect(() => {
    endpoints
      .capaianExplorer()
      .then((x) => {
        setConfig(x);
        const queryId = initialQuery.current.get("indikator");
        const queryRegion = initialQuery.current.get("wilayah_kode");
        setId(
          x.indikator.some((item) => item.id_indikator === queryId)
            ? queryId
            : (x.indikator[0]?.id_indikator ?? ""),
        );
        setRegion(
          x.wilayah.some((item) => item.kode === queryRegion)
            ? queryRegion
            : "65",
        );
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (id)
      endpoints
        .capaianExplorerDetail(id, { tahun: year, wilayah_kode: region })
        .then((x) => {
          if (cancelled) return;
          setDetail(x);
          const queryYear = initialQuery.current.get("tahun");
          initialQuery.current.delete("tahun");
          if (
            !year &&
            queryYear &&
            x.tahun_tersedia.some((item) => String(item) === queryYear)
          ) {
            setYear(queryYear);
          }
        })
        .catch((e) => {
          if (!cancelled) setError(e.message);
        });
    return () => {
      cancelled = true;
    };
  }, [id, year, region]);

  const choices = config.indikator.filter(
    (x) => !group || x.kelompok === group,
  );

  const validParams = () => {
    const current = new URLSearchParams(location.search);
    const params = new URLSearchParams();
    const queryId = current.get("indikator");
    const queryRegion = current.get("wilayah_kode");
    const queryYear = current.get("tahun");
    if (config.indikator.some((item) => item.id_indikator === queryId))
      params.set("indikator", queryId);
    if (config.wilayah.some((item) => item.kode === queryRegion))
      params.set("wilayah_kode", queryRegion);
    if (detail?.tahun_tersedia.some((item) => String(item) === queryYear))
      params.set("tahun", queryYear);
    return params;
  };

  const updateQuery = (key, value, clearYear = false) => {
    const params = validParams();
    if (clearYear) params.delete("tahun");
    if (value) params.set(key, value);
    else params.delete(key);
    params.sort();
    navigate(
      { pathname: location.pathname, search: params.toString() },
      { replace: true },
    );
  };

  const selectIndicator = (value) => {
    setDetail(null);
    setId(value);
    setYear("");
    updateQuery("indikator", value, true);
  };
  const setGroupFilter = (value) => {
    setGroup(value);
    const first = config.indikator.find((x) => !value || x.kelompok === value);
    selectIndicator(first?.id_indikator || "");
  };

  /* Cincin tracker mengukur jarak menuju target 2029. Horizon lima tahun
     masih bisa ditindaklanjuti perencana tahun ini dan membedakan kemajuan
     antarindikator dengan lebih jelas. */
  const progress = detail?.progres_2029;
  const donutRest = ct.grid;
  const donut = [
    { name: "Progres", value: progress ?? 0, color: seriesColor(0) },
    {
      name: "Sisa",
      value:
        progress === null || progress === undefined
          ? 100
          : Math.max(0, 100 - progress),
      color: donutRest,
    },
  ];
  const barData = (detail?.series || [])
    .map((x, index) => ({
      ...x,
      previousYear: index > 0 ? detail.series[index - 1].tahun : null,
      previousValue: index > 0 ? detail.series[index - 1].nilai : null,
    }))
    .filter((x) => x.growth !== null);
  const growthColor = seriesColor(0);
  const targetColor = ct.axis;
  const previous = detail?.series
    .filter((point) => point.tahun < detail.tahun)
    .at(-1);
  const difference =
    typeof detail?.nilai_tahun === "number" &&
    typeof previous?.nilai === "number"
      ? detail.nilai_tahun - previous.nilai
      : null;
  const cardItem = detail && {
    ...detail,
    nilai: detail.nilai_tahun,
    kode: [detail.kode_indikator],
    tahun: detail.tahun_target_analisis,
    target:
      detail.tahun_target_analisis === 2029
        ? detail.target_2029
        : detail.target_2045,
    target_teks:
      detail.tahun_target_analisis === 2029
        ? detail.target_2029_teks
        : detail.target_2045_teks,
    perubahan: difference,
    arah_perubahan: difference > 0 ? "NAIK" : difference < 0 ? "TURUN" : null,
    pembanding_label:
      previous?.label_periode || (previous ? `Tahun ${previous.tahun}` : null),
  };

  return (
    <Shell
      active={RUTE.capaian}
      title="Evaluasi Capaian"
      subtitle="Pantau perubahan tahunan dan progres indikator terverifikasi menuju target Kalimantan Utara 2029"
    >
      <AnalysisNav
        active={RUTE.capaian}
        params={konteksEvaluasi(location.search)}
      />
      {error && (
        <div className="error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <section
        className="achievement-filters portal-filters"
        aria-label="Filter evaluasi capaian"
      >
        <div className="field">
          <label htmlFor="capaian-kelompok">Kelompok</label>
          <Combobox
            id="capaian-kelompok"
            value={group}
            onChange={setGroupFilter}
            options={[
              { value: "", label: "Semua kelompok" },
              ...config.kelompok.map((x) => ({ value: x, label: x })),
            ]}
            ariaLabel="Kelompok indikator"
            placeholder="Semua kelompok"
            searchable
          />
        </div>
        <div className="field">
          <label htmlFor="capaian-indikator">Indikator</label>
          <Combobox
            id="capaian-indikator"
            value={id}
            onChange={selectIndicator}
            options={choices.map((x) => ({
              value: x.id_indikator,
              label: x.nama_indikator,
              code: x.kode_indikator,
            }))}
            ariaLabel="Indikator yang dianalisis"
            placeholder="Pilih indikator"
            emptyText="Tidak ada indikator yang cocok"
            searchable
          />
        </div>
        <div className="field">
          <label htmlFor="capaian-tahun">Tahun Analisis</label>
          <Combobox
            id="capaian-tahun"
            value={year || String(detail?.tahun || "")}
            onChange={(value) => {
              setDetail(null);
              setYear(value);
              updateQuery("tahun", value);
            }}
            options={(detail?.tahun_tersedia || []).map((x) => ({
              value: String(x),
              label: String(x),
            }))}
            ariaLabel="Tahun analisis"
            placeholder="Tahun"
          />
        </div>
        <div className="field">
          <label htmlFor="capaian-wilayah">Wilayah</label>
          <Combobox
            id="capaian-wilayah"
            value={region}
            onChange={(value) => {
              setDetail(null);
              setRegion(value);
              setYear("");
              updateQuery("wilayah_kode", value, true);
            }}
            options={config.wilayah.map((x) => ({
              value: x.kode,
              label: x.nama,
            }))}
            ariaLabel="Wilayah"
            placeholder="Pilih wilayah"
          />
        </div>
      </section>

      {detail && (
        <>
          <section className="achievement-overview">
            <div className="achievement-heading">
              <span>
                Indikator {detail.kategori}-{detail.kode_indikator}
              </span>
              <h2>{detail.nama_indikator}</h2>
              <p>
                {detail.kelompok} ·{" "}
                {detail.arah_target === "TURUN"
                  ? "Semakin rendah semakin baik"
                  : detail.arah_target === "NAIK"
                    ? "Semakin tinggi semakin baik"
                    : "Arah target belum ditentukan"}
              </p>
            </div>
            <div className="achievement-number">
              <h3>{year ? `Angka Tahun ${detail.tahun}` : "Angka Terbaru"}</h3>
              <LatestValueCard item={cardItem} />
            </div>
            {detail.catatan_wilayah && (
              <PortalNotice tone="warning">
                {detail.catatan_wilayah}
              </PortalNotice>
            )}

            <div className="achievement-grid">
              <VizPanel
                label="Perubahan Tahunan"
                summary="Setiap batang membandingkan realisasi dengan tahun sebelumnya. Arah perubahan ditampilkan tanpa penilaian baik atau buruk."
                headingLevel={3}
                config={
                  barData.length
                    ? {
                        growth: {
                          label: "Perubahan Tahunan",
                          color: growthColor,
                        },
                      }
                    : null
                }
                table={{
                  columns: [
                    { key: "tahun", label: "Tahun", numeric: true },
                    { key: "realisasi", label: "Realisasi" },
                    { key: "target", label: "Target" },
                    { key: "perubahan", label: "Perubahan" },
                  ],
                  rows: barData.map((x) => ({
                    key: x.tahun,
                    tahun: x.tahun,
                    realisasi: valueLabel(x.nilai, x.nilai_teks, detail.satuan),
                    target: valueLabel(x.target, null, detail.satuan),
                    perubahan: `${softNumber(x.growth)}%`,
                  })),
                }}
              >
                {barData.length ? (
                  <BarChart
                    data={barData}
                    margin={{ top: 15, right: 15, left: 18, bottom: 5 }}
                  >
                    <CartesianGrid stroke={ct.grid} vertical={false} />
                    <XAxis
                      dataKey="tahun"
                      tick={{ fontSize: 11.5, fill: ct.axis }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(x) => `${x}%`}
                      tick={{ fontSize: 11, fill: ct.axis }}
                      axisLine={false}
                      tickLine={false}
                      label={{
                        value: "Perubahan (%)",
                        angle: -90,
                        position: "insideLeft",
                        fill: ct.axis,
                        fontSize: 11,
                      }}
                    />
                    <ReferenceLine
                      y={0}
                      stroke={ct.baseline}
                      strokeWidth={1.5}
                    />
                    <ChartTooltip
                      cursor={{ fill: ct.cursor }}
                      content={<AnnualChangeTooltip unit={detail.satuan} />}
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar
                      dataKey="growth"
                      name="Perubahan Tahunan"
                      radius={[6, 6, 0, 0]}
                      animationDuration={ct.motion}
                    >
                      {barData.map((x) => (
                        <Cell
                          key={x.tahun}
                          fill={growthColor}
                          opacity={x.tahun === detail.tahun ? 1 : 0.62}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <Empty className="min-h-52 gap-4">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Activity size={26} />
                      </EmptyMedia>
                      <EmptyTitle>Perubahan Tahunan Belum Tersedia</EmptyTitle>
                      <EmptyDescription>
                        Diperlukan minimal dua tahun realisasi terverifikasi.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </VizPanel>

              <VizPanel
                label="Progres Terhadap Target 2029"
                summary="Progres menuju target antara 2029; target akhir 2045 ditampilkan terpisah."
                headingLevel={3}
                config={
                  progress == null
                    ? null
                    : {
                        Progres: { label: "Progres", color: growthColor },
                        Sisa: { label: "Sisa", color: donutRest },
                      }
                }
                table={{
                  columns: [
                    { key: "komponen", label: "Komponen" },
                    { key: "persentase", label: "Persentase" },
                  ],
                  rows: [
                    {
                      key: "progres",
                      komponen: "Progres",
                      persentase:
                        progress == null ? null : `${softNumber(progress)}%`,
                    },
                    {
                      key: "sisa",
                      komponen: "Sisa",
                      persentase:
                        progress == null
                          ? null
                          : `${softNumber(Math.max(0, 100 - progress))}%`,
                    },
                  ],
                }}
                overlay={
                  progress == null ? null : (
                    <div className="tracker-center">
                      <strong>
                        <CountUp value={progress} format={softNumber} />%
                      </strong>
                      <span>menuju 2029</span>
                    </div>
                  )
                }
                footer={
                  <dl className="tracker-stats">
                    {[
                      [
                        `Realisasi ${detail.label_periode || detail.tahun || "Belum tersedia"}`,
                        valueLabel(
                          detail.nilai_tahun,
                          detail.nilai_teks,
                          detail.satuan,
                        ),
                      ],
                      [
                        "Target 2029",
                        valueLabel(
                          detail.target_2029,
                          detail.target_2029_teks,
                          detail.satuan,
                        ),
                      ],
                      [
                        "Target 2045",
                        valueLabel(
                          detail.target_2045,
                          detail.target_2045_teks,
                          detail.satuan,
                        ),
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                }
              >
                {progress == null ? (
                  <Empty className="min-h-52 gap-4">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Activity size={26} />
                      </EmptyMedia>
                      <EmptyTitle>Progres belum tersedia</EmptyTitle>
                      <EmptyDescription>
                        Realisasi dan target 2029 diperlukan untuk menghitung
                        progres.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <PieChart>
                    <Pie
                      data={donut}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={76}
                      outerRadius={106}
                      startAngle={90}
                      endAngle={-270}
                      stroke={ct.surface}
                      strokeWidth={2}
                      animationDuration={ct.motion}
                    >
                      {donut.map((x) => (
                        <Cell key={x.name} fill={x.color} />
                      ))}
                    </Pie>
                    <ChartTooltip
                      content={<TooltipCard formatter={(v) => `${v}%`} />}
                    />
                    <ChartLegend
                      content={<ChartLegendContent nameKey="name" />}
                    />
                  </PieChart>
                )}
              </VizPanel>
            </div>
          </section>

          <VizPanel
            label={`Jalur Menuju Target ${detail.tahun_target_analisis}`}
            summary="Realisasi terverifikasi dan jalur linear menuju target. Jalur linear bukan proyeksi resmi."
            config={
              detail.projection.some((x) => x.realisasi !== null)
                ? {
                    realisasi: {
                      label: "Realisasi Terverifikasi",
                      color: growthColor,
                    },
                    jalur_target: {
                      label: "Jalur Linear ke Target",
                      color: targetColor,
                    },
                  }
                : null
            }
            table={{
              columns: [
                { key: "tahun", label: "Tahun", numeric: true },
                { key: "realisasi", label: "Realisasi" },
                { key: "target", label: "Target" },
                { key: "perubahan", label: "Perubahan" },
              ],
              rows: detail.projection.map((x) => ({
                key: x.tahun,
                tahun: x.tahun,
                realisasi: valueLabel(x.realisasi, null, detail.satuan),
                target: valueLabel(x.jalur_target, null, detail.satuan),
                perubahan: valueLabel(
                  detail.series.find((point) => point.tahun === x.tahun)
                    ?.growth ?? null,
                  null,
                  "%",
                ),
              })),
            }}
            footer={
              <div className="insight-box">
                <Sparkles size={20} />
                <div>
                  <b>Insight Otomatis</b>
                  {String(detail.insight || "")
                    .split("\n")
                    .filter(Boolean)
                    .map((paragraf, i) => (
                      <p key={i}>{paragraf}</p>
                    ))}
                </div>
              </div>
            }
          >
            {detail.projection.some((x) => x.realisasi !== null) ? (
              <LineChart
                data={detail.projection}
                margin={{ top: 20, right: 28, left: 5, bottom: 8 }}
              >
                <CartesianGrid stroke={ct.grid} vertical={false} />
                <XAxis
                  dataKey="tahun"
                  tick={{ fontSize: 11.5, fill: ct.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: ct.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <ChartTooltip
                  cursor={{ stroke: ct.baseline, strokeWidth: 1 }}
                  content={
                    <TooltipCard
                      formatter={(v) => valueLabel(v, null, detail.satuan)}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="realisasi"
                  name="Realisasi terverifikasi"
                  stroke={growthColor}
                  strokeWidth={2.5}
                  connectNulls
                  dot={{
                    r: 4,
                    fill: ct.surface,
                    stroke: growthColor,
                    strokeWidth: 2.5,
                  }}
                  activeDot={{ r: 6, strokeWidth: 2.5, stroke: ct.surface }}
                  animationDuration={ct.motion}
                />
                <Line
                  type="linear"
                  dataKey="jalur_target"
                  name="Jalur linear ke target"
                  stroke={targetColor}
                  strokeWidth={2}
                  strokeDasharray="8 6"
                  connectNulls
                  dot={{ r: 3.5 }}
                  animationDuration={ct.motion}
                />
                <ChartLegend content={<ChartLegendContent />} />
              </LineChart>
            ) : (
              <Empty className="min-h-52 gap-4">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Activity size={26} />
                  </EmptyMedia>
                  <EmptyTitle>Seri data belum tersedia</EmptyTitle>
                  <EmptyDescription>
                    Visualisasi akan muncul setelah data wilayah diverifikasi.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </VizPanel>
        </>
      )}

      {!detail && !error && (
        <div className="portal-surface">
          <ChartSkeleton height={320} />
        </div>
      )}
    </Shell>
  );
}

/* ==========================================================================
   Detail indikator
   ========================================================================== */
