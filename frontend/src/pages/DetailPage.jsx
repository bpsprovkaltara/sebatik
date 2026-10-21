import { RUTE, ke } from "../lib/rute";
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
import { Reveal } from "../components/motion/Reveal";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Inbox,
  RotateCcw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";
import { CapaianBadge } from "../components/charts/CapaianBadge";
import { Shell } from "../components/layout/Shell";
import { Alert, AlertDescription, AlertTitle } from "../components/ui/alert";
import { LatestValueCard } from "../components/charts/LatestValueCard";
import { VizPanel } from "../components/charts/VizPanel";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "../components/ui/chart";
import { valueLabel } from "../lib/format";

export default function DetailPage() {
  /* id dibaca dari rute, bukan diteruskan pemanggil: halaman ini kini menjadi
     tujuan router, bukan komponen yang dipilih manual oleh App. */
  const { id } = useParams();
  const [hasil, setHasil] = useState({ status: "loading", id, item: null });
  const [retry, setRetry] = useState(0);
  const ct = chartTheme();

  useEffect(() => {
    let cancelled = false;
    if (!/^(ISV|IUP)-\d{3}$/.test(id || "")) {
      setHasil({ status: "not-found", id, item: null });
      return;
    }
    setHasil({ status: "loading", id, item: null });
    endpoints
      .detailIndikator(id)
      .then((item) => {
        if (!cancelled) setHasil({ status: "ready", id, item });
      })
      .catch((error) => {
        if (!cancelled)
          setHasil({
            status: error.status === 404 ? "not-found" : "failed",
            id,
            item: null,
          });
      });
    return () => {
      cancelled = true;
    };
  }, [id, retry]);

  if (hasil.id !== id || hasil.status !== "ready")
    return (
      <Shell
        active={RUTE.indikator}
        title="Detail Indikator"
        subtitle="Rincian indikator dan data terverifikasi"
      >
        {hasil.id !== id || hasil.status === "loading" ? (
          <div
            className="portal-surface"
            role="status"
            aria-label="Memuat indikator"
          >
            <ChartSkeleton height={300} />
          </div>
        ) : hasil.status === "not-found" ? (
          <section className="portal-state-card">
            <Empty className="min-h-52 gap-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox size={26} />
                </EmptyMedia>
                <EmptyTitle>Indikator tidak ditemukan</EmptyTitle>
                <EmptyDescription>
                  Periksa tautan indikator atau kembali ke daftar Jelajah
                  Indikator.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
            <a href={ke(RUTE.indikator)} className="detail-action-link">
              <ArrowLeft size={16} /> Kembali ke Jelajah Indikator
            </a>
          </section>
        ) : (
          <Alert variant="destructive" className="portal-state-card">
            <AlertTriangle size={18} />
            <AlertTitle>Rincian belum dapat dimuat</AlertTitle>
            <AlertDescription>
              Coba lagi beberapa saat. Data indikator tidak berubah.
            </AlertDescription>
            <button
              type="button"
              className="detail-action-link"
              onClick={() => setRetry((value) => value + 1)}
            >
              <RotateCcw size={16} /> Coba lagi
            </button>
          </Alert>
        )}
      </Shell>
    );

  const item = hasil.item;

  const years = [...new Set(item.nilai.map((x) => x.tahun))].sort();
  const chart = years.map((t) => ({
    tahun: t,
    realisasi: item.nilai.find((x) => x.tahun === t && x.jenis === "realisasi")
      ?.nilai,
    target: item.nilai.find((x) => x.tahun === t && x.jenis === "target")
      ?.nilai,
  }));
  const previous = item.tren
    ?.filter((point) => point.tahun < item.tahun_terakhir_realisasi)
    .at(-1);
  const difference =
    typeof item.nilai_terakhir === "number" &&
    typeof previous?.nilai === "number"
      ? item.nilai_terakhir - previous.nilai
      : null;
  const cardItem = {
    ...item,
    kode: [item.id_indikator],
    nilai: item.nilai_terakhir,
    tahun: item.tahun_terakhir_realisasi,
    target: item.target_tahun_sama,
    perubahan: difference,
    arah_perubahan: difference > 0 ? "NAIK" : difference < 0 ? "TURUN" : null,
    pembanding_label: previous ? `Tahun ${previous.tahun}` : null,
    label_periode: item.tahun_terakhir_realisasi
      ? `Tahun ${item.tahun_terakhir_realisasi}`
      : null,
  };

  return (
    <Shell
      active={RUTE.indikator}
      title={item.nama_indikator}
      subtitle={`${item.id_indikator} · ${item.kelompok}`}
    >
      <a href={ke(RUTE.indikator)} className="back">
        <ArrowLeft size={15} /> Kembali ke Jelajah Indikator
      </a>

      <Reveal as="section" className="portal-surface detail-head">
        <div>
          <span className={`category ${item.kategori.toLowerCase()}`}>
            {item.id_indikator}
          </span>
          <p>
            {item.kelompok} · Arah baik:{" "}
            {item.arah_baik_terverifikasi && item.arah_baik
              ? item.arah_baik
              : "Belum tersedia"}
          </p>
        </div>
        <CapaianBadge status={item.status_capaian} />
      </Reveal>

      <section className="detail-latest">
        <h2>Angka Terbaru</h2>
        <LatestValueCard item={cardItem} />
      </section>

      <VizPanel
        label="Realisasi dan Target"
        summary="Seri realisasi terverifikasi dan target tercatat per tahun."
        config={{
          realisasi: { label: "Realisasi", color: seriesColor(0) },
          target: { label: "Target", color: seriesColor(2) },
        }}
        table={{
          columns: [
            { key: "tahun", label: "Tahun", numeric: true },
            { key: "realisasi", label: "Realisasi" },
            { key: "target", label: "Target" },
          ],
          rows: chart.map((point) => ({
            key: point.tahun,
            tahun: point.tahun,
            realisasi: valueLabel(point.realisasi, null, item.satuan),
            target: valueLabel(point.target, null, item.satuan),
          })),
        }}
      >
        {/* Perlakuan sama dengan grafik utama di penjelajah indikator: capaian
            berisi, acuan tipis, tidak ada garis putus-putus. */}
        <ComposedChart
          data={chart}
          margin={{ top: 12, right: 20, left: 0, bottom: 4 }}
        >
          <defs>
            <linearGradient id="grad-detail" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesColor(0)} stopOpacity={0.26} />
              <stop offset="100%" stopColor={seriesColor(0)} stopOpacity={0} />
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
                formatter={(v) => valueLabel(v, null, item.satuan)}
              />
            }
          />
          <Line
            dataKey="target"
            name="Target"
            type="monotone"
            stroke={seriesColor(2)}
            strokeWidth={1.75}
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
            dataKey="realisasi"
            name="Realisasi"
            type="monotone"
            stroke={seriesColor(0)}
            strokeWidth={2.75}
            fill="url(#grad-detail)"
            dot={{
              r: 3.5,
              fill: ct.surface,
              stroke: seriesColor(0),
              strokeWidth: 2,
            }}
            activeDot={{ r: 6, strokeWidth: 2.5, stroke: ct.surface }}
            animationDuration={ct.motion}
          />
          <ChartLegend content={<ChartLegendContent />} />
        </ComposedChart>
      </VizPanel>

      <div className="detail-columns">
        <Card className="portal-card">
          <CardHeader>
            <CardTitle>
              <h2>Metadata Indikator</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {[
              ["Definisi", item.metadata?.definisi],
              ["Rumus perhitungan", item.metadata?.rumus_mentah],
              ["Interpretasi", item.metadata?.interpretasi],
              ["Sumber data", item.metadata?.sumber_data],
              ["Frekuensi", item.metadata?.frekuensi],
            ].map(([k, v]) => (
              <details key={k}>
                <summary>{k}</summary>
                <p>{v || "Belum tersedia"}</p>
              </details>
            ))}
          </CardContent>
        </Card>

        <Card className="portal-card governance">
          <CardHeader>
            <CardTitle>
              <h2>Tata Kelola</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <dt>Penghasil</dt>
              <dd>{item.penghasil || "-"}</dd>
              <dt>K/L pengampu</dt>
              <dd>{item.kl_pengampu || "-"}</dd>
              <dt>OPD penanggung jawab</dt>
              <dd>{item.opd_penanggung_jawab || "-"}</dd>
              <dt>Tim PJK</dt>
              <dd>{item.tim_pjk || "-"}</dd>
            </dl>
            {[
              ["Metadata", item.link_metadata],
              ["Publikasi", item.link_publikasi],
              ["Data mentah", item.link_data],
            ]
              .filter((x) => x[1])
              .map((x) => (
                <a key={x[0]} href={x[1]} target="_blank" rel="noreferrer">
                  {x[0]} (tautan luar)
                </a>
              ))}
          </CardContent>
        </Card>
      </div>

      <Card className="portal-card">
        <CardHeader className="portal-card-heading">
          <CardTitle>
            <h2>Tabel Nilai</h2>
          </CardTitle>
          <a
            className="detail-action-link"
            href={`/api/v1/indikator/${id}/unduh.csv`}
          >
            <Download size={15} /> Unduh indikator
          </a>
        </CardHeader>
        <CardContent>
          <Table className="value-table">
            <TableHeader>
              <TableRow>
                <TableHead className="numeric-cell">Tahun</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead className="numeric-cell">Nilai</TableHead>
                <TableHead>Sumber</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {item.nilai.map((x, i) => (
                <TableRow key={i}>
                  <TableCell className="numeric-cell mono">{x.tahun}</TableCell>
                  <TableCell>{x.jenis}</TableCell>
                  <TableCell className="numeric-cell mono">
                    {x.nilai ?? "Belum tersedia"}
                  </TableCell>
                  <TableCell>{x.sumber_sheet}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Shell>
  );
}

/* ==========================================================================
   Insight makro
   ========================================================================== */
