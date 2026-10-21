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
import { VizPanel } from "../components/charts/VizPanel";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "../components/ui/chart";
import { Reveal } from "../components/motion/Reveal";
import { Combobox } from "../components/ui/combobox";
import { Activity, AlertTriangle, Building2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import { CardRail } from "../components/home/CardRail";
import { Shell } from "../components/layout/Shell";
import { AnalysisNav } from "../components/layout/AnalysisNav";
import { PortalNotice } from "../components/layout/PortalNotice";
import { KaltaraMap } from "../components/maps/KaltaraMap";
import {
  keteranganSatuan,
  stripUnit,
  tanpaRilisTercatat,
  teksPerbandingan,
  valueLabel,
  valueParts,
  valueTone,
} from "../lib/format";

export default function InsightPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialQuery = useRef(new URLSearchParams(location.search));
  const [data, setData] = useState(null),
    [indicator, setIndicator] = useState(""),
    [region, setRegion] = useState("65"),
    [mapRegion, setMapRegion] = useState(""),
    [error, setError] = useState("");
  const ct = chartTheme();

  useEffect(() => {
    let cancelled = false;
    endpoints
      .insight({ indikator_id: indicator, wilayah_kode: region })
      .then((x) => {
        if (cancelled) return;
        setData(x);
        const requestedIndicator = initialQuery.current.get("indikator");
        const requestedRegion = initialQuery.current.get("wilayah_kode");
        initialQuery.current.delete("indikator");
        initialQuery.current.delete("wilayah_kode");
        if (
          !indicator &&
          x.indikator_makro.some(
            (item) => item.id_indikator === requestedIndicator,
          )
        )
          setIndicator(requestedIndicator);
        if (
          region === "65" &&
          x.wilayah_opsi.some((item) => item.kode === requestedRegion)
        )
          setRegion(requestedRegion);
        if (x.perbandingan_wilayah?.length)
          setMapRegion((current) => current || x.perbandingan_wilayah[0].kode);
      })
      .catch(() => {
        if (!cancelled) setError("Insight wilayah belum dapat dimuat.");
      });
    return () => {
      cancelled = true;
    };
  }, [indicator, region]);

  const activeRegion = data?.perbandingan_wilayah?.find(
    (x) => x.kode === mapRegion,
  );
  const hasRegional = data?.perbandingan_wilayah?.some(
    (x) => x.nilai !== null || x.nilai_teks,
  );
  const validParams = () => {
    const current = new URLSearchParams(location.search);
    const params = new URLSearchParams();
    const queryIndicator = current.get("indikator");
    const queryRegion = current.get("wilayah_kode");
    const queryYear = current.get("tahun");
    if (
      data?.indikator_makro.some((item) => item.id_indikator === queryIndicator)
    )
      params.set("indikator", queryIndicator);
    if (data?.wilayah_opsi.some((item) => item.kode === queryRegion))
      params.set("wilayah_kode", queryRegion);
    // Insight tidak memilih tahun, tetapi Capaian tetap dapat memvalidasinya
    // saat pengguna kembali lewat navigasi Evaluasi.
    if (/^(19|20)\d{2}$|^2100$/.test(queryYear || ""))
      params.set("tahun", queryYear);
    return params;
  };
  const updateQuery = (key, value, clearIndicator = false) => {
    const params = validParams();
    if (clearIndicator) params.delete("indikator");
    if (value) params.set(key, value);
    else params.delete(key);
    params.sort();
    navigate(
      { pathname: location.pathname, search: params.toString() },
      { replace: true },
    );
  };

  return (
    <Shell
      active={RUTE.insight}
      title="Insight Wilayah"
      subtitle="Situasi indikator makro Kalimantan Utara berdasarkan tahun berjalan atau data terverifikasi terakhir yang tersedia"
    >
      <AnalysisNav
        active={RUTE.insight}
        params={konteksEvaluasi(location.search)}
      />
      {error && (
        <div className="error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <section className="insight-toolbar portal-filters portal-insight-toolbar">
        <strong>Indikator makro pembangunan</strong>
        <div className="field">
          <label htmlFor="insight-wilayah">Wilayah</label>
          <Combobox
            id="insight-wilayah"
            value={region}
            onChange={(value) => {
              setRegion(value);
              setIndicator("");
              setData(null);
              updateQuery("wilayah_kode", value, true);
            }}
            options={(data?.wilayah_opsi || []).map((x) => ({
              value: x.kode,
              label: x.nama,
            }))}
            ariaLabel="Wilayah"
            placeholder="Pilih wilayah"
          />
        </div>
      </section>

      {/* Kartu pemilih memakai rel yang sama dengan korsel beranda, tetapi tanpa
        putaran otomatis — lihat catatan di CardRail. Isi kartu dan aksinya
        tidak berubah: satu klik tetap memuat tren dan perbandingan wilayah
        untuk indikator itu. */}
      <Reveal as="div" delay={60}>
        <CardRail
          count={data?.indikator_makro?.length || 0}
          className="macro-selector"
        >
          {(data?.indikator_makro || []).map((x, i) => {
            const nilai = valueParts(x.nilai, x.nilai_teks, x.satuan);
            return (
              <button
                key={x.id_indikator}
                className={
                  data?.indikator_aktif?.id_indikator === x.id_indikator
                    ? "active"
                    : ""
                }
                style={{ "--tone": `var(--series-${(i % 6) + 1})` }}
                onClick={() => {
                  setIndicator(x.id_indikator);
                  updateQuery("indikator", x.id_indikator);
                }}
                aria-pressed={
                  data?.indikator_aktif?.id_indikator === x.id_indikator
                }
              >
                {/* Label periode memakai keterangan terperinci dari backend bila
                ada — "Semester 2 2025", "Triwulan II 2025" — sebab nilai yang
                ditampilkan memang diambil dari periode terakhir yang disetujui,
                bukan dari tahunnya secara utuh. Menulis "2025" saja membuat
                angka semesteran terbaca seolah angka setahun penuh. */}
                <span>
                  {tanpaRilisTercatat(x.label_periode) ||
                    x.tahun ||
                    "Belum ada tahun"}
                </span>
                <strong className={valueTone(x.nilai).trim()}>
                  <span>{nilai.number}</span>
                  {nilai.unit && (
                    <small
                      className={`selector-unit${nilai.unit === "%" ? " is-symbol" : ""}`}
                    >
                      {nilai.unit}
                    </small>
                  )}
                </strong>
                <b>{stripUnit(x.nama_indikator)}</b>
                <small>{keteranganSatuan(x.satuan)}</small>
                <small className="growth-flat">
                  {x.perubahan === null || x.perubahan === undefined
                    ? teksPerbandingan(x)
                    : `${x.perubahan > 0 ? "↑" : x.perubahan < 0 ? "↓" : "—"} ${teksPerbandingan(x)}`}
                </small>
              </button>
            );
          })}
        </CardRail>
      </Reveal>

      {data?.indikator_aktif && (
        <section className="insight-analysis portal-insight-analysis">
          <header className="portal-insight-header">
            <small>
              {data.indikator_aktif.kode_indikator} ·{" "}
              {data.indikator_aktif.tahun || "Belum ada data"}
            </small>
            <h2>{stripUnit(data.indikator_aktif.nama_indikator)}</h2>
            <p>
              Sumber Data: {data.indikator_aktif.sumber_data || "Belum dicatat"}
            </p>
          </header>
          <div className="insight-layout">
            <div className="macro-trend">
              <h3>Tren Provinsi Kalimantan Utara</h3>
              {data.series.length ? (
                <>
                  {/* Satuan dipisah dari angkanya dan turun ke barisnya sendiri
                  dengan ukuran lebih kecil. Sebagai satu untai — "157,09 Juta
                  Rupiah" — tiap kartu tahun jadi selebar nama satuannya, dan
                  lima kartu berderet melampaui lebar panel sehingga deretnya
                  harus digeser mendatar hanya untuk membaca tahun terakhir. */}
                  <div className="series-cards">
                    {data.series.map((x) => {
                      const nilai = valueParts(
                        x.nilai,
                        null,
                        data.indikator_aktif.satuan,
                      );
                      return (
                        <div
                          className={
                            x.tahun === data.indikator_aktif.tahun
                              ? "selected"
                              : ""
                          }
                          key={x.tahun}
                        >
                          <span>{x.tahun}</span>
                          <b>
                            {nilai.number}
                            {nilai.unit && (
                              <i
                                className={
                                  nilai.unit === "%" ? "is-symbol" : ""
                                }
                              >
                                {nilai.unit}
                              </i>
                            )}
                          </b>
                          <small className="growth-flat">
                            {x.growth === null
                              ? "Belum tersedia"
                              : `${x.growth > 0 ? "↑" : x.growth < 0 ? "↓" : "—"} ${Math.abs(x.growth)}%`}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                  <VizPanel
                    label="Tren Provinsi Kalimantan Utara"
                    summary="Seri nilai provinsi yang telah terverifikasi."
                    config={{
                      nilai: { label: "Nilai Provinsi", color: seriesColor(1) },
                    }}
                    table={{
                      columns: [
                        { key: "tahun", label: "Tahun", numeric: true },
                        { key: "nilai", label: "Nilai Provinsi" },
                      ],
                      rows: data.series.map((point) => ({
                        key: point.tahun,
                        tahun: point.tahun,
                        nilai: valueLabel(
                          point.nilai,
                          point.nilai_teks,
                          data.indikator_aktif.satuan,
                        ),
                      })),
                    }}
                  >
                    <AreaChart
                      data={data.series}
                      margin={{ top: 18, right: 22, left: 0, bottom: 5 }}
                    >
                      <defs>
                        <linearGradient
                          id="grad-insight"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={seriesColor(1)}
                            stopOpacity={0.3}
                          />
                          <stop
                            offset="100%"
                            stopColor={seriesColor(1)}
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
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
                            formatter={(v) =>
                              valueLabel(v, null, data.indikator_aktif.satuan)
                            }
                          />
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="nilai"
                        name="Nilai"
                        stroke={seriesColor(1)}
                        strokeWidth={2.5}
                        fill="url(#grad-insight)"
                        dot={{
                          r: 4,
                          fill: ct.surface,
                          stroke: seriesColor(1),
                          strokeWidth: 2.5,
                        }}
                        activeDot={{
                          r: 6,
                          strokeWidth: 2.5,
                          stroke: ct.surface,
                        }}
                        animationDuration={ct.motion}
                      />
                      <ChartLegend content={<ChartLegendContent />} />
                    </AreaChart>
                  </VizPanel>
                </>
              ) : (
                <Empty className="min-h-52 gap-4">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Activity size={26} />
                    </EmptyMedia>
                    <EmptyTitle>Data makro wilayah belum tersedia</EmptyTitle>
                    <EmptyDescription>
                      Nilai akan muncul setelah diverifikasi.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </div>

            <div className="macro-regional">
              <Card className="macro-map portal-card">
                <CardHeader>
                  <CardTitle>
                    <h3>Peta Kabupaten/Kota</h3>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <KaltaraMap
                    regions={data.perbandingan_wilayah}
                    selected={mapRegion}
                    onSelect={setMapRegion}
                    unit={data.indikator_aktif.satuan}
                  />
                  <div className="selected-region">
                    <span>{activeRegion?.nama}</span>
                    <b>
                      {valueLabel(
                        activeRegion?.nilai,
                        activeRegion?.nilai_teks,
                        data.indikator_aktif.satuan,
                      )}
                    </b>
                    <small>
                      {activeRegion?.status === "TERSEDIA"
                        ? "Data terverifikasi"
                        : "Belum ada data"}
                    </small>
                  </div>
                </CardContent>
              </Card>
              <VizPanel
                label="Perbandingan Kabupaten/Kota"
                summary="Realisasi setiap wilayah yang tersedia pada periode terpilih."
                config={
                  hasRegional
                    ? { nilai: { label: "Nilai", color: seriesColor(0) } }
                    : null
                }
                table={{
                  columns: [
                    { key: "wilayah", label: "Wilayah" },
                    { key: "nilai", label: "Nilai" },
                    { key: "tahun", label: "Tahun" },
                  ],
                  rows: data.perbandingan_wilayah.map((point) => ({
                    key: point.kode,
                    wilayah: point.nama,
                    nilai: valueLabel(
                      point.nilai,
                      point.nilai_teks,
                      data.indikator_aktif.satuan,
                    ),
                    tahun: point.tahun,
                  })),
                }}
              >
                {hasRegional ? (
                  <BarChart
                    data={data.perbandingan_wilayah}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid stroke={ct.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: ct.axis }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="nama"
                      width={90}
                      tick={{ fontSize: 11, fill: ct.axis }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ChartTooltip
                      cursor={{ fill: ct.cursor }}
                      content={
                        <TooltipCard
                          formatter={(v) =>
                            valueLabel(v, null, data.indikator_aktif.satuan)
                          }
                        />
                      }
                    />
                    <Bar
                      dataKey="nilai"
                      name="Nilai"
                      fill={seriesColor(0)}
                      radius={[0, 6, 6, 0]}
                      barSize={15}
                      animationDuration={ct.motion}
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                  </BarChart>
                ) : (
                  <Empty className="min-h-40 gap-3 p-4">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Building2 size={20} />
                      </EmptyMedia>
                      <EmptyTitle>Belum ada data kabupaten/kota</EmptyTitle>
                      <EmptyDescription>
                        Grafik akan terisi setelah verifikasi wilayah.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </VizPanel>
            </div>
          </div>
          {data.catatan_wilayah && (
            <PortalNotice tone="warning">{data.catatan_wilayah}</PortalNotice>
          )}
        </section>
      )}

      {!data && !error && (
        <div className="portal-surface">
          <ChartSkeleton height={300} />
        </div>
      )}
    </Shell>
  );
}

/* ==========================================================================
   Validitas
   ========================================================================== */
