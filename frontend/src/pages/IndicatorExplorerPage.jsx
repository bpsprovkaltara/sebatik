import { RUTE } from "../lib/rute";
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
import { ProseText } from "../components/content/ProseText";
import { Combobox } from "../components/ui/combobox";
import { AlertTriangle, Building2, Database } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import { Shell } from "../components/layout/Shell";
import { KaltaraMap } from "../components/maps/KaltaraMap";
import {
  indicatorTitle,
  plainValue,
  stripUnit,
  valueLabel,
} from "../lib/format";

/* Nama kelompok ditulis panjang di basis data karena mengikuti rumusan RPJPD.
   Enam nama utuh tidak muat dalam satu baris tombol, sedangkan memotongnya
   dengan elipsis membuat ketiga "Transformasi ..." tampak kembar. Karena itu
   dipendekkan dengan aturan, bukan daftar hafalan: bagian sesudah koma pertama
   selalu rincian yang bisa ditanggalkan, dan "dan" diringkas jadi "&". Nama
   utuhnya tetap terbaca lewat `title` saat kursor singgah. */
/* Ekor "Indonesia Emas 2045" ikut ditanggalkan. Ia horizon yang sama untuk
   seluruh dasbor — sudah tertulis di judul beranda dan di kepala bagian
   sasaran visi — jadi mengulangnya di dalam ruas tombol hanya memakan lebar,
   dan lebar itulah yang tadinya mendorong pemilih tahun turun ke baris kedua.
   Nama utuhnya tetap terbaca lewat `title` saat kursor singgah. */
const groupLabel = (name) =>
  name
    .split(",")[0]
    .replace(/\s*Indonesia Emas\s*\d{4}\s*$/i, "")
    .replace(/\bdan\b/gi, "&")
    .trim();

/* Sasaran Visi berdiri paling kiri, bukan di tengah deret menurut abjad. Ia
   rujukan utama dasbor ini — kelompok IUP di sebelahnya adalah penjabaran di
   bawahnya — dan ia pula yang terbuka saat halaman dimuat, jadi ruas terpilih
   sebaiknya juga ruas pertama. Dikenali lewat kategori ISV, bukan lewat nama
   kelompoknya, supaya urutannya tidak putus kalau namanya diubah di basis
   data. Sisanya mempertahankan urutan asli dari server. */
const isVisionGroup = (group) =>
  group.indikator.some((x) => x.kategori === "ISV");
const orderGroups = (data) =>
  [...(data || [])].sort(
    (a, b) => Number(isVisionGroup(b)) - Number(isVisionGroup(a)),
  );

export default function IndicatorExplorerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialQuery = useRef(new URLSearchParams(location.search));
  const [groups, setGroups] = useState([]),
    [group, setGroup] = useState(""),
    [indicator, setIndicator] = useState(""),
    [detail, setDetail] = useState(null),
    [year, setYear] = useState(""),
    [region, setRegion] = useState(""),
    [error, setError] = useState("");
  const ct = chartTheme();

  useEffect(() => {
    endpoints
      .indikatorExplorer()
      .then((x) => {
        const ordered = orderGroups(x.data);
        setGroups(ordered);
        /* Kelompok pembuka adalah Sasaran Visi — kini juga kelompok pertama pada
         deretnya, jadi cukup diambil dari ujung kiri kecuali halaman ini
         dibuka dengan indikator tertentu di alamatnya. */
        const requestedIndicator = initialQuery.current.get("indikator");
        const requested = ordered.find((g) =>
          g.indikator.some((i) => i.id_indikator === requestedIndicator),
        );
        const opening = requested || ordered[0];
        if (opening) {
          setGroup(opening.kelompok);
          setIndicator(
            requestedIndicator && requested
              ? requestedIndicator
              : opening.indikator[0]?.id_indikator || "",
          );
        }
      })
      .catch(() =>
        setError("Daftar indikator belum dapat dimuat. Coba lagi nanti."),
      );
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (indicator)
      endpoints
        .indikatorExplorerDetail(indicator, { tahun: year })
        .then((x) => {
          if (cancelled) return;
          setDetail(x);
          const requestedYear = initialQuery.current.get("tahun");
          initialQuery.current.delete("tahun");
          if (
            !year &&
            requestedYear &&
            x.tahun_tersedia.some((item) => String(item) === requestedYear)
          )
            setYear(requestedYear);
          if (x.wilayah?.length)
            setRegion((current) => current || x.wilayah[0].kode);
        })
        .catch(() => {
          if (!cancelled) setError("Rincian indikator belum dapat dimuat.");
        });
    return () => {
      cancelled = true;
    };
  }, [indicator, year]);

  const currentGroup = groups.find((x) => x.kelompok === group);
  const selectedRegion = detail?.wilayah?.find((x) => x.kode === region);
  const validParams = () => {
    const current = new URLSearchParams(location.search);
    const params = new URLSearchParams();
    const queryIndicator = current.get("indikator");
    const queryYear = current.get("tahun");
    if (
      groups.some((entry) =>
        entry.indikator.some((item) => item.id_indikator === queryIndicator),
      )
    )
      params.set("indikator", queryIndicator);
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
  const chooseIndicator = (value) => {
    setIndicator(value);
    setYear("");
    setDetail(null);
    setError("");
    updateQuery("indikator", value, true);
  };
  const chooseGroup = (value) => {
    setGroup(value);
    const g = groups.find((x) => x.kelompok === value);
    chooseIndicator(g?.indikator[0]?.id_indikator || "");
  };
  const hasRegional = detail?.wilayah?.some(
    (x) => x.nilai !== null || x.nilai_teks,
  );

  return (
    <Shell
      active={RUTE.indikator}
      title="Jelajah Indikator"
      subtitle="Telusuri indikator berdasarkan kelompok, seri realisasi terverifikasi, target, dan pertumbuhan"
    >
      {error && (
        <div className="error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <section className="indicator-browser portal-browser">
        <div className="portal-browser-toolbar">
          <div className="portal-topic-grid" aria-label="Kelompok indikator">
            {groups.map((x, index) => (
              <button
                key={x.kelompok}
                type="button"
                title={x.kelompok}
                className={`portal-topic${group === x.kelompok ? " is-active" : ""}`}
                aria-pressed={group === x.kelompok}
                onClick={() => chooseGroup(x.kelompok)}
              >
                <span className="portal-topic-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{groupLabel(x.kelompok)}</span>
                <small>{x.jumlah} indikator</small>
              </button>
            ))}
          </div>
          <div className="portal-year-field">
            <label htmlFor="jelajah-tahun">Tahun Data Wilayah</label>
            <Combobox
              id="jelajah-tahun"
              value={year || String(detail?.tahun || "")}
              onChange={(value) => {
                setYear(value);
                setDetail(null);
                updateQuery("tahun", value);
              }}
              options={(detail?.tahun_tersedia || []).map((x) => ({
                value: String(x),
                label: String(x),
              }))}
              ariaLabel="Tahun data wilayah"
              placeholder="Tahun"
            />
          </div>
        </div>

        <div className="browser-layout">
          <aside className="indicator-picker">
            <header>
              <b>{group || "Memuat kelompok..."}</b>
              <span>{currentGroup?.jumlah || 0} indikator</span>
            </header>
            <div>
              {currentGroup?.indikator.map((x, index) => (
                <button
                  key={x.id_indikator}
                  className={`portal-indicator-choice${indicator === x.id_indikator ? " active" : ""}`}
                  onClick={() => chooseIndicator(x.id_indikator)}
                  aria-pressed={indicator === x.id_indikator}
                >
                  <i>{String(index + 1).padStart(2, "0")}</i>
                  <span>
                    {stripUnit(x.nama_indikator)}
                    <small>
                      {x.kategori} · {x.kode_indikator}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <div className="indicator-content">
            {detail ? (
              <>
                <header className="indicator-hero">
                  <div>
                    <span>
                      {detail.kategori} · {detail.kode_indikator}
                    </span>
                    <h2>
                      {indicatorTitle(detail.nama_indikator, detail.satuan)}
                    </h2>
                    <p>{detail.arah_pembangunan}</p>
                  </div>
                  {/* Sebagian indikator disusun dari lebih dari satu sumber, dan
                  basis data menuliskannya sebagai satu paragraf bernomor.
                  Dibiarkan begitu, "1. ... ; 2. ..." terbaca sebagai satu
                  kalimat panjang yang penomorannya hilang di tengah baris —
                  jadi di sini ia dipecah kembali menjadi daftar menurun. */}
                  <div className="source-chip">
                    <Database size={17} />
                    <div>
                      <small>Sumber data</small>
                      <ProseText
                        text={detail.sumber_data}
                        fallback="Belum dicatat"
                      />
                    </div>
                  </div>
                </header>

                <div className="series-cards">
                  {detail.series
                    .filter((x) => x.realisasi !== null || x.realisasi_teks)
                    .map((x) => (
                      <div
                        className={x.tahun === detail.tahun ? "selected" : ""}
                        key={x.tahun}
                      >
                        <span>{x.tahun}</span>
                        <b>{plainValue(x.realisasi, x.realisasi_teks)}</b>
                        {x.label_periode &&
                          x.label_periode !== String(x.tahun) && (
                            <small>{x.label_periode}</small>
                          )}
                        <small className="growth-flat">
                          {x.growth === null
                            ? "Belum tersedia"
                            : `${x.growth > 0 ? "↑" : x.growth < 0 ? "↓" : "—"} ${Math.abs(x.growth)}%`}
                        </small>
                      </div>
                    ))}
                </div>

                {/* Realisasi memakai bidang bergradasi, target memakai garis utuh
                yang lebih tipis. Sebelumnya keduanya garis dan target dibedakan
                dengan putus-putus — padahal target adalah angka tercatat, sama
                nyatanya dengan realisasi; putus-putus lazimnya berarti "belum
                terjadi" dan itu menyesatkan di sini. Yang membedakan sekarang
                bobot dan isian: yang berisi adalah capaian, yang tipis adalah
                acuan. */}
                <VizPanel
                  label="Realisasi dan Target"
                  summary="Realisasi provinsi terverifikasi dan target tercatat per tahun."
                  config={{
                    realisasi: {
                      label: "Realisasi Kaltara",
                      color: seriesColor(1),
                    },
                    target: { label: "Target", color: seriesColor(2) },
                  }}
                  table={{
                    columns: [
                      { key: "tahun", label: "Tahun", numeric: true },
                      { key: "realisasi", label: "Realisasi" },
                      { key: "target", label: "Target" },
                      { key: "perubahan", label: "Perubahan" },
                    ],
                    rows: detail.series.map((point) => ({
                      key: point.tahun,
                      tahun: point.tahun,
                      realisasi: valueLabel(
                        point.realisasi,
                        point.realisasi_teks,
                        detail.satuan,
                      ),
                      target: valueLabel(
                        point.target,
                        point.target_teks,
                        detail.satuan,
                      ),
                      perubahan: valueLabel(point.growth, null, "%"),
                    })),
                  }}
                >
                  <ComposedChart
                    data={detail.series}
                    margin={{ top: 18, right: 22, left: 0, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient
                        id="grad-realisasi"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={seriesColor(1)}
                          stopOpacity={0.26}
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
                      tick={{ fontSize: 11.5, fill: ct.axis }}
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
                      dataKey="target"
                      name="Target"
                      stroke={seriesColor(2)}
                      strokeWidth={1.75}
                      connectNulls
                      dot={{
                        r: 2.5,
                        fill: ct.surface,
                        stroke: seriesColor(2),
                        strokeWidth: 1.75,
                      }}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: ct.surface }}
                      animationDuration={ct.motion}
                    />
                    <Area
                      type="monotone"
                      dataKey="realisasi"
                      name="Realisasi Kaltara"
                      stroke={seriesColor(1)}
                      strokeWidth={2.75}
                      fill="url(#grad-realisasi)"
                      connectNulls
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
                  </ComposedChart>
                </VizPanel>
              </>
            ) : (
              <ChartSkeleton height={340} />
            )}
          </div>
        </div>
      </section>

      {detail && (
        <section className="regional-section portal-regional">
          <header className="portal-regional-header">
            <div>
              <small>
                Sebaran wilayah · {detail.tahun || "Belum tersedia"}
              </small>
              <h2>Perbandingan Kabupaten/Kota dan Provinsi Kalimantan Utara</h2>
              {detail.catatan_wilayah && <p>{detail.catatan_wilayah}</p>}
            </div>
            <div className="portal-year-field">
              <label htmlFor="jelajah-wilayah">Wilayah Terpilih</label>
              <Combobox
                id="jelajah-wilayah"
                value={region}
                onChange={setRegion}
                options={detail.wilayah.map((x) => ({
                  value: x.kode,
                  label: x.nama,
                }))}
                ariaLabel="Pilih wilayah"
                placeholder="Pilih wilayah"
              />
            </div>
          </header>
          <div className="regional-layout">
            <Card className="map-panel portal-card">
              <CardHeader>
                <CardTitle>
                  <h3>Peta Kalimantan Utara</h3>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <KaltaraMap
                  regions={detail.wilayah}
                  selected={region}
                  onSelect={setRegion}
                  unit={detail.satuan}
                />
                <div className="selected-region">
                  <span>{selectedRegion?.nama}</span>
                  <b>
                    {valueLabel(
                      selectedRegion?.nilai,
                      selectedRegion?.nilai_teks,
                      detail.satuan,
                    )}
                  </b>
                  <small>
                    {selectedRegion?.status === "TERSEDIA"
                      ? "Data terverifikasi"
                      : "Belum ada data terverifikasi"}
                  </small>
                </div>
              </CardContent>
            </Card>

            <div className="regional-charts">
              <VizPanel
                label="Perbandingan Kabupaten/Kota"
                summary="Nilai wilayah terverifikasi pada tahun terpilih. Kekosongan data tidak dianggap nol."
                config={
                  hasRegional
                    ? { nilai: { label: "Nilai", color: seriesColor(0) } }
                    : null
                }
                table={{
                  columns: [
                    { key: "wilayah", label: "Wilayah" },
                    { key: "realisasi", label: "Realisasi" },
                  ],
                  rows: detail.wilayah.map((point) => ({
                    key: point.kode,
                    wilayah: point.nama,
                    realisasi: valueLabel(
                      point.nilai,
                      point.nilai_teks,
                      detail.satuan,
                    ),
                  })),
                }}
              >
                {hasRegional ? (
                  <BarChart
                    data={detail.wilayah}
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
                      width={92}
                      tick={{ fontSize: 11, fill: ct.axis }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ChartTooltip
                      cursor={{ fill: ct.cursor }}
                      content={
                        <TooltipCard
                          formatter={(v) => valueLabel(v, null, detail.satuan)}
                        />
                      }
                    />
                    <Bar
                      dataKey="nilai"
                      name="Nilai"
                      fill={seriesColor(0)}
                      radius={[0, 6, 6, 0]}
                      barSize={16}
                      animationDuration={ct.motion}
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                  </BarChart>
                ) : (
                  <Empty className="min-h-52 gap-4">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Building2 size={26} />
                      </EmptyMedia>
                      <EmptyTitle>
                        Data kabupaten/kota belum tersedia
                      </EmptyTitle>
                      <EmptyDescription>
                        Grafik akan terisi setelah data wilayah diverifikasi.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </VizPanel>
              <VizPanel
                label="Tren Provinsi Kalimantan Utara"
                summary="Seri realisasi provinsi yang telah terverifikasi."
                config={{
                  realisasi: { label: "Realisasi", color: seriesColor(1) },
                }}
                table={{
                  columns: [
                    { key: "tahun", label: "Tahun", numeric: true },
                    { key: "realisasi", label: "Realisasi" },
                    { key: "perubahan", label: "Perubahan" },
                  ],
                  rows: detail.series.map((point) => ({
                    key: point.tahun,
                    tahun: point.tahun,
                    realisasi: valueLabel(
                      point.realisasi,
                      point.realisasi_teks,
                      detail.satuan,
                    ),
                    perubahan: valueLabel(point.growth, null, "%"),
                  })),
                }}
              >
                <LineChart
                  data={detail.series.filter((x) => x.realisasi !== null)}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid stroke={ct.grid} vertical={false} />
                  <XAxis
                    dataKey="tahun"
                    tick={{ fontSize: 11, fill: ct.axis }}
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
                    name="Realisasi"
                    stroke={seriesColor(1)}
                    strokeWidth={2.5}
                    dot={{
                      r: 3.5,
                      fill: ct.surface,
                      stroke: seriesColor(1),
                      strokeWidth: 2,
                    }}
                    animationDuration={ct.motion}
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                </LineChart>
              </VizPanel>
            </div>
          </div>
        </section>
      )}
    </Shell>
  );
}

/* ==========================================================================
   Capaian menuju 2045
   ========================================================================== */
