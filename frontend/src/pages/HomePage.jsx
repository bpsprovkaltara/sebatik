import "./beranda.css";
import { useEffect, useId, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  Compass,
  Flag,
  Gauge,
  Layers,
  Target,
} from "lucide-react";

import * as endpoints from "../api/endpoints";
import { RUTE, ke } from "../lib/rute";
import { Combobox } from "@/components/ui/combobox";
import { CariIndikator } from "../components/home/CariIndikator";
import { IlustrasiKaltara } from "../components/home/IlustrasiKaltara";
import { SiteFooter } from "../components/layout/SiteFooter";
import { Topbar } from "../components/layout/Topbar";
import { usePageTitle } from "../hooks/usePageTitle";
import {
  fmt,
  hasNumber,
  keteranganSatuan,
  labelPerubahan,
  stripUnit,
  tanpaRilisTercatat,
  teksPerbandingan,
  valueLabel,
  valueParts,
} from "../lib/format";

/* Permintaan beranda yang sedang berjalan, per kunci tahun. StrictMode di
   dev memasang efek dua kali; tanpa dedupe-in-flight ini tiap pembukaan
   beranda mengirim dua permintaan identik. Entri dihapus setelah selesai —
   pemasangan ulang berikutnya (kembali dari halaman lain) tetap meminta
   data segar, hanya permintaan yang benar-benar bersamaan yang dibagikan. */
const berjalan = new Map();
const ambilBeranda = (tahun) => {
  const kunci = String(tahun ?? "");
  if (!berjalan.has(kunci)) {
    const janji = endpoints.beranda({ tahun }).finally(() => {
      berjalan.delete(kunci);
    });
    berjalan.set(kunci, janji);
  }
  return berjalan.get(kunci);
};

/* Pintu tugas di bawah kotak cari. Ruang kerja menuju halaman masuk bagi
   pengunjung umum; petugas diarahkan ke ruang kerjanya setelah masuk. */
const LAYANAN = [
  {
    jalur: RUTE.indikator,
    label: "Jelajah Indikator",
    desc: "Seri realisasi, target, dan pertumbuhan",
  },
  {
    jalur: RUTE.capaian,
    label: "Evaluasi Capaian",
    desc: "Jarak menuju target 2029 dan 2045",
  },
  {
    jalur: RUTE.validitas,
    label: "Mutu Data",
    desc: "Status verifikasi dan metadata",
  },
  {
    jalur: RUTE.masuk,
    label: "Ruang Kerja",
    desc: "Usulan dan verifikasi untuk petugas",
  },
];

/* Kisi angka terbaru menampilkan delapan kartu lebih dulu: dua baris pada
   desktop. Sisanya dibuka atas permintaan, tidak disembunyikan dalam korsel. */
const KARTU_AWAL = 8;

const keIndikator = (id) =>
  ke(`${RUTE.indikator}?indikator=${encodeURIComponent(id)}`);

/* Label periode server bervariasi ("2025", "Tahun 2025", "Tahun 2025 (rilis
   tidak tercatat)"). Di beranda cukup tahunnya atau bulan rilisnya, agar
   baris keterangan seragam antarkartu. */
const periode = (label) => tanpaRilisTercatat(label).replace(/^Tahun /, "");

/* Kartu makro yang namanya, angkanya, dan periodenya sama (indikator yang
   tercatat di ISV sekaligus IUP, mis. Tingkat kemiskinan ISV-004/IUP-014)
   digabung menjadi satu kartu dengan kedua kodenya: dua kartu kembar di
   kisi terbaca sebagai galat, padahal faktanya satu. */
const gabungKembar = (items) => {
  const kartu = [];
  const menurutKunci = new Map();
  for (const x of items) {
    const kunci = [
      x.nama_indikator,
      x.nilai,
      x.nilai_teks,
      x.label_periode,
    ].join("|");
    const ada = menurutKunci.get(kunci);
    if (ada && (hasNumber(x.nilai) || x.nilai_teks))
      ada.kode.push(x.id_indikator);
    else {
      const baru = { ...x, kode: [x.id_indikator] };
      menurutKunci.set(kunci, baru);
      kartu.push(baru);
    }
  }
  return kartu;
};

export default function HomePage() {
  const [year, setYear] = useState(""),
    [data, setData] = useState(null),
    [error, setError] = useState("");
  /* Beranda memakai kerangkanya sendiri, bukan <Shell>, jadi judul tabnya
     dipasang di sini — tanpa ini ia mewarisi judul halaman sebelumnya. */
  usePageTitle("Beranda");

  useEffect(() => {
    let hidup = true;
    ambilBeranda(year)
      .then((x) => {
        if (hidup) setData(x);
      })
      .catch((e) => {
        if (hidup) setError(e.message);
      });
    return () => {
      hidup = false;
    };
  }, [year]);

  /* Tahun tampil = pilihan pengguna, atau tahun muatan ketika ia belum
     memilih. Tahun muatan tidak ditulis balik ke state: menulisnya memicu
     permintaan kedua setiap kali halaman dibuka. */
  const activeYear = year || String(data?.tahun || "");

  return (
    <div className="app bx">
      <Topbar active={RUTE.beranda} />
      <main className="bx-main">
        <section className="bx-hero" aria-labelledby="bx-judul">
          <div className="bx-wrap">
            <div className="bx-hero-top">
              <div className="bx-hero-copy">
                <h1 id="bx-judul">
                  Data Indikator Pembangunan <span>Kalimantan Utara</span>
                </h1>
                <p className="bx-lead">
                  Indikator Sasaran Visi dan Indikator Utama Pembangunan
                  RPJPN–RPJPD 2025–2045, dihimpun BPS Provinsi Kalimantan Utara.
                  Hanya angka terverifikasi yang ditampilkan.
                </p>
                <CariIndikator />
              </div>
              <IlustrasiKaltara />
            </div>
            <nav className="bx-services" aria-label="Pintu masuk utama">
              {LAYANAN.map((x) => (
                <a key={x.jalur} href={ke(x.jalur)} className="bx-service">
                  <b>{x.label}</b>
                  <small>{x.desc}</small>
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              ))}
            </nav>
          </div>
        </section>

        <div className="bx-wrap bx-body">
          {error && (
            <p className="bx-error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              {error}
            </p>
          )}

          <AngkaTerbaru
            items={data?.indikator_makro || []}
            loading={!data}
            tahun={activeYear}
            tahunTersedia={data?.tahun_tersedia || []}
            onTahun={setYear}
          />
          <Kelengkapan
            items={data?.ketersediaan_tahunan || []}
            tahun={activeYear}
            onTahun={setYear}
          />
          <SasaranVisi items={data?.sasaran_visi || []} tahun={activeYear} />
          <Direktori dimensi={data?.ketersediaan_kelompok || []} />
        </div>
      </main>
      <SiteFooter office />
    </div>
  );
}

/* Kisi angka terbaru. Arah perubahan sengaja tidak diberi warna baik/buruk:
   turun bisa baik (kemiskinan, gini) atau buruk (PDRB), dan penilaian itu
   memerlukan arah pembangunan terverifikasi yang tidak dibawa kartu ini. */
function AngkaTerbaru({ items, loading, tahun, tahunTersedia, onTahun }) {
  const [semua, setSemua] = useState(false);
  const kartu = gabungKembar(items);
  const tampil = semua ? kartu : kartu.slice(0, KARTU_AWAL);
  return (
    <section className="bx-section bx-figures" aria-labelledby="bx-angka">
      <div className="bx-section-head">
        <h2 id="bx-angka">Angka Terbaru</h2>
        <div className="bx-year">
          <span id="bx-tahun-label">Tahun Data</span>
          <Combobox
            name="tahun"
            value={tahun}
            onChange={onTahun}
            ariaLabel="Tahun Data"
            ariaDescribedBy="bx-tahun-label"
            options={[...tahunTersedia]
              .reverse()
              .map((x) => ({ value: String(x), label: String(x) }))}
            className="bx-year-trigger"
          />
        </div>
      </div>
      <ul className="bx-figure-grid">
        {tampil.map((x) => {
          const nilai = valueParts(x.nilai, x.nilai_teks, x.satuan);
          const ada = hasNumber(x.nilai) || Boolean(x.nilai_teks);
          const naik = x.arah_perubahan === "NAIK",
            turun = x.arah_perubahan === "TURUN";
          return (
            <li key={x.id_indikator}>
              <a className="bx-figure" href={keIndikator(x.id_indikator)}>
                <span
                  className="bx-figure-name"
                  title={stripUnit(x.nama_indikator)}
                >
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
                  <span className="bx-figure-value is-empty">
                    Belum tersedia
                  </span>
                )}
                {/* Kode, satuan (hanya bila belum tertulis di samping angka),
                  dan periode. */}
                <span className="bx-figure-meta">
                  {[
                    x.kode.join(" · "),
                    !(ada && nilai.unit) && keteranganSatuan(x.satuan),
                    x.label_periode && periode(x.label_periode),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {/* Kartu kosong sudah berkata "Belum tersedia"; baris pembanding
                  hanya untuk angka yang ada, supaya tidak mengulang kabar yang
                  sama. */}
                {ada && (
                  <span className="bx-figure-change">
                    {naik && <ArrowUp size={16} aria-label="Naik" />}
                    {turun && <ArrowDown size={16} aria-label="Turun" />}
                    {hasNumber(x.perubahan)
                      ? `${labelPerubahan(x.perubahan, x.satuan)} dibanding ${periode(x.pembanding_label) || "tahun sebelumnya"}`
                      : teksPerbandingan(x)}
                  </span>
                )}
                {/* Selalu dirender, juga saat target kosong, supaya baris
                  pembanding di setiap kartu berada di posisi yang sama. */}
                <span className="bx-figure-target">
                  Target {x.tahun}:{" "}
                  {hasNumber(x.target) || x.target_teks
                    ? valueLabel(x.target, x.target_teks, x.satuan)
                    : "Belum tersedia"}
                </span>
              </a>
            </li>
          );
        })}
        {loading &&
          Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="bx-figure is-loading" aria-hidden="true" />
          ))}
      </ul>
      {kartu.length > KARTU_AWAL && (
        <button
          type="button"
          className="bx-more"
          aria-expanded={semua}
          onClick={() => setSemua(!semua)}
        >
          {semua
            ? "Tampilkan lebih sedikit"
            : `Tampilkan semua ${kartu.length} indikator makro`}
        </button>
      )}
    </section>
  );
}

/* Kelengkapan data: berapa indikator yang sudah punya angka terverifikasi.
   Kiri menjawab "tahun ini sudah seberapa lengkap" (cincin + rincian ISV/IUP),
   kanan menjawab "bagaimana dari tahun ke tahun" (kolom per tahun). Kolom
   adalah tombol: memilihnya sama dengan memilih tahun di pemilih Angka
   Terbaru, jadi seluruh beranda pindah ke tahun itu. */
function Kelengkapan({ items, tahun, onTahun }) {
  const dipilih = items.find((x) => String(x.tahun) === tahun);
  const berjalan = new Date().getFullYear();
  if (!items.length) return null;
  return (
    <section className="bx-section bx-avail" aria-labelledby="bx-lengkap">
      <div className="bx-section-head">
        <h2 id="bx-lengkap">Kelengkapan Data</h2>
      </div>
      <p className="bx-avail-intro">
        Indikator dihitung <b>berdata</b> bila sudah memiliki angka realisasi
        terverifikasi untuk tahun tersebut. Semakin tinggi, semakin lengkap
        gambaran pembangunan yang bisa dievaluasi.
      </p>
      <div className="bx-avail-body">
        {dipilih && (
          <div className="bx-avail-now">
            <h3>Tahun {dipilih.tahun}</h3>
            <div className="bx-ring-wrap">
              <Cincin persen={dipilih.persentase} />
              <p className="bx-ring-text">
                <strong>{dipilih.terisi}</strong>
                <span>dari {dipilih.total} indikator berdata</span>
                <small>
                  {dipilih.total - dipilih.terisi} belum memiliki data
                  terverifikasi
                </small>
              </p>
            </div>
            <dl className="bx-avail-split">
              {[
                ["Sasaran Visi (ISV)", dipilih.isv],
                ["Indikator Utama (IUP)", dipilih.iup],
              ].map(
                ([label, x]) =>
                  x && (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <span className="bx-bar" aria-hidden="true">
                          <span style={{ "--w": `${x.persentase}%` }} />
                        </span>
                        <span className="bx-num">
                          {x.terisi} dari {x.total}
                        </span>
                      </dd>
                    </div>
                  ),
              )}
            </dl>
          </div>
        )}
        <div className="bx-avail-trend">
          <h3>Dari Tahun ke Tahun</h3>
          <p className="bx-avail-hint">
            Persentase indikator berdata. Pilih tahun untuk melihat rinciannya.
          </p>
          <ol className="bx-cols">
            {items.map((x) => {
              const aktif = String(x.tahun) === tahun;
              return (
                <li key={x.tahun}>
                  <button
                    type="button"
                    className="bx-col"
                    aria-pressed={aktif}
                    aria-label={`${x.tahun}: ${x.terisi} dari ${x.total} indikator berdata (${fmt.format(x.persentase)}%)`}
                    onClick={() => onTahun(String(x.tahun))}
                  >
                    <span className="bx-col-val">
                      {fmt.format(x.persentase)}%
                    </span>
                    <span className="bx-col-track">
                      <span style={{ "--h": `${x.persentase}%` }} />
                    </span>
                    <span className="bx-col-year">{x.tahun}</span>
                    {x.tahun === berjalan && (
                      <small className="bx-tag">berjalan</small>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* Cincin persentase; angkanya ditulis di sebelahnya sebagai teks. */
function Cincin({ persen }) {
  const r = 52,
    keliling = 2 * Math.PI * r;
  return (
    <svg className="bx-ring" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r={r} className="bx-ring-track" />
      <circle
        cx="60"
        cy="60"
        r={r}
        className="bx-ring-fill"
        strokeDasharray={`${(persen / 100) * keliling} ${keliling}`}
      />
      <text x="60" y="66" textAnchor="middle">
        {fmt.format(persen)}%
      </text>
    </svg>
  );
}

/* Sepuluh indikator sasaran visi sebagai tabel berkelompok. Kosong ditulis
   "Belum tersedia", tidak pernah 0. */
function SasaranVisi({ items, tahun }) {
  if (!items.length) return null;
  const kelompok = items.reduce((acc, x) => {
    (acc[x.arah_pembangunan] ??= []).push(x);
    return acc;
  }, {});
  return (
    <section className="bx-section" aria-labelledby="bx-isv">
      <div className="bx-section-head">
        <h2 id="bx-isv">Sasaran Visi Indonesia Emas 2045</h2>
        <a className="bx-head-link" href={ke(RUTE.capaian)}>
          Evaluasi Capaian <ChevronRight size={16} aria-hidden="true" />
        </a>
      </div>
      <table className="bx-table">
        <caption className="sr-only">
          Realisasi terbaru hingga {tahun} dan target {tahun} indikator sasaran
          visi
        </caption>
        <thead>
          <tr>
            <th scope="col">Indikator</th>
            <th scope="col" className="bx-num">
              Realisasi Terbaru
            </th>
            <th scope="col" className="bx-num">
              Target {tahun}
            </th>
          </tr>
        </thead>
        {Object.entries(kelompok).map(([nama, daftar]) => (
          <tbody key={nama}>
            <tr className="bx-group">
              <th scope="colgroup" colSpan={3}>
                {nama}
              </th>
            </tr>
            {daftar.map((x) => {
              const ada = hasNumber(x.nilai) || Boolean(x.nilai_teks);
              return (
                <tr key={x.id_indikator}>
                  <th scope="row">
                    <a href={keIndikator(x.id_indikator)}>
                      {stripUnit(x.nama_indikator)}
                    </a>
                    <small>{keteranganSatuan(x.satuan)}</small>
                  </th>
                  {/* Server dapat mengisi celah tahun dengan angka terakhir
                    (mis. IBEI 2024 pada tabel 2025). Periode asli selalu
                    ditulis di bawah angkanya, supaya angka lama tidak terbaca
                    sebagai realisasi tahun yang dipilih. */}
                  <td
                    className={`bx-num${ada ? "" : " is-empty"}`}
                    data-label="Realisasi Terbaru"
                  >
                    {ada
                      ? valueLabel(x.nilai, x.nilai_teks, x.satuan)
                      : "Belum tersedia"}
                    {ada && x.label_periode && (
                      <small
                        className={
                          periode(x.label_periode).includes(tahun)
                            ? undefined
                            : "is-older"
                        }
                      >
                        {periode(x.label_periode)}
                      </small>
                    )}
                  </td>
                  <td
                    className={`bx-num${hasNumber(x.target) || x.target_teks ? "" : " is-empty"}`}
                    data-label={`Target ${tahun}`}
                  >
                    {hasNumber(x.target) || x.target_teks
                      ? valueLabel(x.target, x.target_teks, x.satuan)
                      : "Belum tersedia"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </section>
  );
}

/* Direktori topik: empat lapisan kerangka pembangunan sebagai ubin tab, lalu
   kartu kelompok bernomor. Batang di tiap kartu = jumlah indikator kelompok
   itu dibanding kelompok terbesar pada lapisan yang sama (data, bukan hiasan).
   Setiap kartu tertaut ke indikator pertamanya di penjelajah. */
const LAPISAN = {
  sasaran_visi: { ikon: Target, satuan: "sasaran" },
  misi_agenda: { ikon: Flag, satuan: "agenda" },
  arah_ie: { ikon: Compass, satuan: "arah" },
  indikator_induk: { ikon: Gauge, satuan: "kelompok" },
};
const lapisan = (kode) => LAPISAN[kode] || { ikon: Layers, satuan: "kelompok" };

/* Lapisan Indikator Utama berisi 45 kelompok; dua belas pertama cukup untuk
   memberi gambaran, sisanya dibuka atas permintaan. */
const TOPIK_AWAL = 12;

function Direktori({ dimensi }) {
  const [aktif, setAktif] = useState(0);
  const [semua, setSemua] = useState(false);
  const dasar = useId();
  if (!dimensi.length) return null;
  const pilih = (i) => {
    setAktif(i);
    setSemua(false);
  };
  const pindah = (e) => {
    const langkah = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (langkah === undefined) return;
    e.preventDefault();
    const berikut = (aktif + langkah + dimensi.length) % dimensi.length;
    pilih(berikut);
    document.getElementById(`${dasar}-tab-${berikut}`)?.focus();
  };
  const terpilih = dimensi[aktif];
  const terbesar = Math.max(
    ...terpilih.kelompok.map((x) => x.jumlah_indikator),
  );
  const total = terpilih.kelompok.reduce((n, x) => n + x.jumlah_indikator, 0);
  const tampil = semua
    ? terpilih.kelompok
    : terpilih.kelompok.slice(0, TOPIK_AWAL);
  return (
    <section className="bx-section bx-dir" aria-labelledby="bx-direktori">
      <div className="bx-section-head">
        <h2 id="bx-direktori">Jelajahi Menurut Kerangka Pembangunan</h2>
      </div>
      <div className="bx-tabs" role="tablist" aria-label="Lapisan kerangka">
        {dimensi.map((x, i) => {
          const { ikon: Ikon, satuan } = lapisan(x.kode);
          return (
            <button
              key={x.kode}
              id={`${dasar}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={i === aktif}
              aria-controls={`${dasar}-panel`}
              tabIndex={i === aktif ? 0 : -1}
              onClick={() => pilih(i)}
              onKeyDown={pindah}
            >
              <span className="bx-tab-icon">
                <Ikon size={20} aria-hidden="true" />
              </span>
              <span className="bx-tab-text">
                <b>{x.label}</b>
                <small>
                  {x.jumlah_kelompok} {satuan}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      <div
        id={`${dasar}-panel`}
        role="tabpanel"
        aria-labelledby={`${dasar}-tab-${aktif}`}
        className="bx-tabpanel"
      >
        <p className="bx-dir-note">
          {terpilih.jumlah_kelompok} {lapisan(terpilih.kode).satuan} pada
          lapisan {terpilih.label}, mencakup {total} indikator. Pilih satu untuk
          membuka indikatornya di penjelajah.
        </p>
        <ul className="bx-topics">
          {tampil.map((item, i) => (
            <li key={item.nama}>
              <a href={keIndikator(item.id_indikator[0])}>
                <span className="bx-topic-no" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="bx-topic-name">{item.nama}</span>
                <span className="bx-topic-foot">
                  <small>{item.jumlah_indikator} indikator</small>
                  <span className="bx-topic-bar" aria-hidden="true">
                    <span
                      style={{
                        "--w": `${(item.jumlah_indikator / terbesar) * 100}%`,
                      }}
                    />
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
        {terpilih.kelompok.length > TOPIK_AWAL && (
          <button
            type="button"
            className="bx-more"
            aria-expanded={semua}
            onClick={() => setSemua(!semua)}
          >
            {semua
              ? "Tampilkan lebih sedikit"
              : `Tampilkan semua ${terpilih.kelompok.length} ${lapisan(terpilih.kode).satuan}`}
          </button>
        )}
      </div>
    </section>
  );
}
