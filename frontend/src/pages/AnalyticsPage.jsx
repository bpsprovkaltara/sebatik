import { RUTE, konteksEvaluasi } from "../lib/rute";
import * as endpoints from "../api/endpoints";
import { chartTheme } from "../theme";
import { capaianColor, seriesColor } from "../tokens";
import { TooltipCard } from "../components/charts/TooltipCard";
import { VizPanel } from "../components/charts/VizPanel";
import { PortalNotice } from "../components/layout/PortalNotice";
import { Combobox } from "../components/ui/combobox";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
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
import { AlertTriangle, Inbox } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from "recharts";
import { Shell } from "../components/layout/Shell";
import { AnalysisNav } from "../components/layout/AnalysisNav";
import { valueLabel } from "../lib/format";

export default function AnalyticsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialQuery = useRef(new URLSearchParams(location.search));
  /* Indikator terpilih sengaja tidak punya nilai bawaan berupa ID tertulis:
     ID seperti itu ikut basi setiap kali daftar indikator berganti versi, dan
     halaman akan meminta indikator yang sudah tidak ada. Pilihan awal diambil
     dari daftar yang benar-benar dimuat. */
  const [cards, setCards] = useState([]),
    [id, setId] = useState(""),
    [gap, setGap] = useState(null),
    [change, setChange] = useState(null),
    [rank, setRank] = useState(null),
    [x, setX] = useState(""),
    [y, setY] = useState(""),
    [corr, setCorr] = useState(null),
    [error, setError] = useState("");
  const ct = chartTheme();

  useEffect(() => {
    let cancelled = false;
    endpoints
      .capaian()
      .then((response) => {
        if (cancelled) return;
        const daftar = response.data || [];
        const requested = initialQuery.current.get("indikator");
        setCards(daftar);
        if (daftar.length) {
          const first = daftar.some((item) => item.id_indikator === requested)
            ? requested
            : daftar[0].id_indikator;
          setId(first);
          setX(first);
          setY((daftar[1] || daftar[0]).id_indikator);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Daftar indikator belum dapat dimuat.");
      });
    endpoints
      .peringkat()
      .then((value) => {
        if (!cancelled) setRank(value);
      })
      .catch(() => {
        if (!cancelled) setError("Peringkat belum dapat dimuat.");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setGap(null);
    setChange(null);
    Promise.all([endpoints.gap(id), endpoints.selisihTahunan(id)])
      .then(([nextGap, nextChange]) => {
        if (cancelled) return;
        setGap(nextGap);
        setChange(nextChange);
      })
      .catch(() => {
        if (!cancelled) setError("Analisis indikator belum dapat dimuat.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);
  useEffect(() => {
    if (!x || !y) return;
    let cancelled = false;
    setCorr(null);
    endpoints
      .korelasi(x, y)
      .then((result) => {
        if (!cancelled) setCorr(result);
      })
      .catch(() => {
        if (!cancelled) setError("Korelasi belum dapat dimuat.");
      });
    return () => {
      cancelled = true;
    };
  }, [x, y]);

  const opts = cards.map((i) => ({
    value: i.id_indikator,
    label: i.nama_indikator,
    code: i.id_indikator,
  }));
  const upColor = capaianColor("TERCAPAI"),
    downColor = capaianColor("PERLU_PERHATIAN");
  const selectedCard = cards.find((item) => item.id_indikator === id);
  const arahTerverifikasi = Boolean(
    selectedCard?.arah_baik_terverifikasi && change?.arah_baik,
  );
  const validParams = () => {
    const params = new URLSearchParams();
    const current = new URLSearchParams(location.search);
    const requested = current.get("indikator");
    const region = current.get("wilayah_kode");
    const year = current.get("tahun");
    if (cards.some((item) => item.id_indikator === requested))
      params.set("indikator", requested);
    // Analitik tidak memfilter wilayah/tahun. Bawa bentuk query yang sah;
    // Capaian memeriksa keanggotaan wilayah dan tahun saat rute dibuka.
    if (/^65(?:\d{2})?$/.test(region || "")) params.set("wilayah_kode", region);
    if (/^(19|20)\d{2}$|^2100$/.test(year || "")) params.set("tahun", year);
    return params;
  };
  const chooseIndicator = (value) => {
    setId(value);
    const params = validParams();
    if (value) params.set("indikator", value);
    else params.delete("indikator");
    navigate(
      { pathname: location.pathname, search: params.toString() },
      { replace: true },
    );
  };

  return (
    <Shell
      active={RUTE.analitik}
      title="Analitik Lanjutan"
      subtitle="Tren, gap target, perbandingan antar-indikator, dan korelasi"
    >
      <AnalysisNav
        active={RUTE.analitik}
        params={konteksEvaluasi(location.search)}
      />
      {error && (
        <div className="error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}
      <PortalNotice tone="warning">
        Required run-rate adalah ekstrapolasi linear sederhana, bukan proyeksi
        resmi.
      </PortalNotice>

      <section className="portal-analytics-section">
        <div className="portal-analytics-heading">
          <label htmlFor="analitik-indikator">Indikator</label>
          <Combobox
            id="analitik-indikator"
            value={id}
            onChange={chooseIndicator}
            options={opts}
            ariaLabel="Pilih indikator"
            placeholder="Pilih indikator"
          />
        </div>
        <VizPanel
          label="Tren dan Selisih Tahunan"
          summary={
            arahTerverifikasi
              ? "Warna menunjukkan perbaikan sesuai arah indikator terverifikasi."
              : "Perubahan ditampilkan netral karena arah indikator belum diverifikasi."
          }
          config={{
            selisih: { label: "Selisih Tahunan", color: seriesColor(0) },
          }}
          table={{
            columns: [
              { key: "tahun", label: "Tahun", numeric: true },
              { key: "selisih", label: "Selisih" },
              { key: "arah", label: "Arah" },
            ],
            rows: (change?.data || []).map((point) => ({
              key: point.tahun,
              tahun: point.tahun,
              selisih: valueLabel(point.selisih, null, selectedCard?.satuan),
              arah: !arahTerverifikasi
                ? "Belum diverifikasi"
                : point.membaik
                  ? "Membaik"
                  : "Memburuk",
            })),
          }}
        >
          <BarChart
            data={change?.data || []}
            margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
          >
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
            <ReferenceLine y={0} stroke={ct.baseline} strokeWidth={1.5} />
            <ChartTooltip
              cursor={{ fill: ct.cursor }}
              content={
                <TooltipCard
                  formatter={(v) => valueLabel(v, null, selectedCard?.satuan)}
                />
              }
            />
            <Bar
              dataKey="selisih"
              name="Selisih"
              radius={[6, 6, 0, 0]}
              animationDuration={ct.motion}
            >
              {(change?.data || []).map((v) => (
                <Cell
                  key={v.tahun}
                  fill={
                    !arahTerverifikasi
                      ? seriesColor(0)
                      : v.membaik
                        ? upColor
                        : downColor
                  }
                />
              ))}
            </Bar>
            <ChartLegend content={<ChartLegendContent />} />
          </BarChart>
        </VizPanel>
      </section>

      <div className="two-col">
        <Card className="portal-card">
          <CardHeader>
            <CardTitle>
              <h2>Gap Terhadap Target</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="gap-cards">
              <div>
                <span>Target 2029</span>
                <b>
                  {valueLabel(gap?.target_2029, null, selectedCard?.satuan)}
                </b>
                <small>
                  Gap {valueLabel(gap?.gap_2029, null, selectedCard?.satuan)}
                </small>
              </div>
              <div>
                <span>Target 2045</span>
                <b>
                  {valueLabel(gap?.target_2045, null, selectedCard?.satuan)}
                </b>
                <small>
                  Gap {valueLabel(gap?.gap_2045, null, selectedCard?.satuan)}
                </small>
              </div>
              <div>
                <span>Status jalur</span>
                <b>
                  {gap?.status_jalur?.replaceAll("_", " ") || "Belum tersedia"}
                </b>
                <small>
                  Historis{" "}
                  {gap?.laju_historis?.toFixed?.(3) ?? "Belum tersedia"} / tahun
                </small>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="portal-card">
          <CardHeader>
            <CardTitle>
              <h2>Perbaikan Terbesar</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="ranking">
              {rank?.perbaikan_terbesar?.slice(0, 5).map((item) => (
                <li key={item.id_indikator}>
                  <span>{item.nama_indikator}</span>
                  <b>{item.skor_perbaikan?.toFixed?.(2) ?? "Belum tersedia"}</b>
                </li>
              ))}
            </ol>
            {!rank?.perbaikan_terbesar?.length && <p>Belum tersedia</p>}
          </CardContent>
        </Card>
      </div>

      <section className="portal-correlation">
        <div className="portal-analytics-heading">
          <label htmlFor="korelasi-x">Indikator Sumbu X</label>
          <div className="select-pair">
            <Combobox
              id="korelasi-x"
              value={x}
              onChange={setX}
              options={opts}
              ariaLabel="Indikator sumbu X"
              placeholder="Sumbu X"
            />
            <Combobox
              id="korelasi-y"
              value={y}
              onChange={setY}
              options={opts}
              ariaLabel="Indikator sumbu Y"
              placeholder="Sumbu Y"
            />
          </div>
          <label htmlFor="korelasi-y">Indikator Sumbu Y</label>
        </div>
        <VizPanel
          label="Korelasi Antar-Indikator"
          summary="Korelasi bukan sebab-akibat. Pearson hanya ditampilkan untuk sedikitnya empat tahun berimpitan."
          config={
            corr?.n >= 4 && typeof corr.pearson === "number"
              ? { pasangan: { label: "Pasangan Data", color: seriesColor(0) } }
              : null
          }
          collapseChartOnMobile
          table={{
            columns: [
              { key: "tahun", label: "Tahun", numeric: true },
              { key: "x", label: "Indikator X" },
              { key: "y", label: "Indikator Y" },
            ],
            rows:
              corr?.n >= 4
                ? (corr.data || []).map((point) => ({
                    key: point.tahun,
                    tahun: point.tahun,
                    x: valueLabel(
                      point.x,
                      null,
                      cards.find((item) => item.id_indikator === x)?.satuan,
                    ),
                    y: valueLabel(
                      point.y,
                      null,
                      cards.find((item) => item.id_indikator === y)?.satuan,
                    ),
                  }))
                : [],
          }}
          legend={
            corr?.n >= 4 && typeof corr.pearson === "number" ? (
              <span>● Pasangan data tahun berimpitan</span>
            ) : null
          }
          footer={
            <>
              <p>
                {corr?.n >= 4 && typeof corr.pearson === "number"
                  ? `Pearson r = ${corr.pearson} · n = ${corr.n}`
                  : `n = ${corr?.n ?? "Belum tersedia"}`}
              </p>
              <p>Korelasi statistik tidak membuktikan hubungan sebab-akibat.</p>
            </>
          }
        >
          {!corr || corr.n < 4 || typeof corr.pearson !== "number" ? (
            <Empty className="min-h-52 gap-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox size={26} />
                </EmptyMedia>
                <EmptyTitle>
                  {corr && corr.n < 4
                    ? "Korelasi disembunyikan"
                    : "Korelasi belum tersedia"}
                </EmptyTitle>
                <EmptyDescription>
                  {!corr
                    ? "Pilih dua indikator untuk memuat pasangan data."
                    : corr.n < 4
                      ? `Hanya ${corr.n} tahun berimpitan; diperlukan sedikitnya 4 tahun.`
                      : "Seri data belum memenuhi syarat perhitungan Pearson."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ScatterChart margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={ct.grid} />
              <XAxis
                dataKey="x"
                name="X"
                tick={{ fontSize: 11.5, fill: ct.axis }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                dataKey="y"
                name="Y"
                tick={{ fontSize: 11.5, fill: ct.axis }}
                axisLine={false}
                tickLine={false}
              />
              <ChartTooltip
                cursor={{ strokeDasharray: "4 4", stroke: ct.baseline }}
                content={<TooltipCard />}
              />
              <Scatter
                data={corr?.data || []}
                fill={seriesColor(0)}
                animationDuration={ct.motion}
              />
            </ScatterChart>
          )}
        </VizPanel>
      </section>
    </Shell>
  );
}

/* ==========================================================================
   Ruang kerja berbasis peran
   ========================================================================== */
