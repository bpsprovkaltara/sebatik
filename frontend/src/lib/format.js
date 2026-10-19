export const fmt = new Intl.NumberFormat("id-ID");
export const changeNumber = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/* Satu aturan satuan untuk kartu, tabel, tooltip, dan peta (spec 2026-09-11 §7.1).
   Indeks skala 0–100 dibaca "poin"; indeks skala lain dibiarkan tanpa akhiran
   karena "0,38 poin" untuk rasio gini justru menyesatkan — skalanya tertulis di
   baris keterangan. Kata biasa dikecilkan ("juta rupiah"), singkatan seperti
   SBM, Rp, dan kWh dibiarkan apa adanya. */
const INDEKS = /^indeks\b/i;
const SKALA_SERATUS = /0\s*[–-]\s*100/;
const kecilkanKata = (satuan) =>
  satuan
    .split(" ")
    .map((kata) => (/^[A-Z][a-z]{2,}$/.test(kata) ? kata.toLowerCase() : kata))
    .join(" ");
export const satuanRingkas = (satuan) => {
  if (!satuan) return "";
  if (/persen|%/i.test(satuan)) return "%";
  if (INDEKS.test(satuan)) return SKALA_SERATUS.test(satuan) ? "poin" : "";
  return kecilkanKata(satuan);
};

const RINGKAS_KETERANGAN = [
  [/^Persen RT \(%\)$/, "Persen rumah tangga"],
  [/\s*\(%\)\s*y-on-y$/, ", y-on-y"],
  [/\s*\(%\)$/, ""],
];
export const keteranganSatuan = (satuan) => {
  if (!satuan) return "Satuan belum ditetapkan";
  return `Satuan: ${RINGKAS_KETERANGAN.reduce((teks, [pola, ganti]) => teks.replace(pola, ganti), satuan.trim())}`;
};

export const valueLabel = (value, text, unit) => {
  if (value === null || value === undefined) return text || "Belum tersedia";
  const suffix = satuanRingkas(unit);
  return `${fmt.format(value)}${suffix === "%" ? "%" : suffix ? ` ${suffix}` : ""}`;
};

/* Selisih dua angka persen adalah "poin persen", bukan persen: TPT turun dari
   3,90% ke 3,85% berarti turun 0,05 poin persen, bukan 0,05%. */
export const labelPerubahan = (selisih, satuan) => {
  const angka = changeNumber.format(Math.abs(selisih));
  const ringkas = satuanRingkas(satuan);
  if (ringkas === "%") return `${angka} poin persen`;
  return ringkas ? `${angka} ${ringkas}` : angka;
};

/* Nilai lama indikator berkala tanpa catatan rilis berlabel "Tahun 2025 (rilis
   tidak tercatat)" dari server. Di tampilan makro keterangan itu hanya bunyi
   tanpa makna — tidak ada informasi yang ditambahkan di luar tahunnya — jadi
   akhiran "(rilis tidak tercatat)" dibuang. Tampilan lain (Capaian, Explorer)
   tetap memakai label jujur dari backend. */
export const tanpaRilisTercatat = (label) =>
  (label || "").replace(/ \(rilis tidak tercatat\)$/, "");

export const keteranganKartu = (item) =>
  [
    keteranganSatuan(item.satuan),
    item.label_periode && tanpaRilisTercatat(item.label_periode),
  ]
    .filter(Boolean)
    .join(" · ");

/* Pembanding selalu periode yang sama tahun lalu (dipilih server). Arah selisih
   (naik/turun) sudah ditandai panah di luar teks, jadi teks cukup menyebut
   selisih dan periode pembandingnya. Kata "dibanding" wajib: tanpa itu
   "204,95 juta rupiah (2025)" terbaca sebagai nilai 2025, bukan selisihnya
   terhadap 2025. Bila datanya belum ada,
   kartu mengatakannya terang-terangan alih-alih diam atau diam-diam
   membandingkan dengan angka tahunan. */
export const teksPerbandingan = (item) => {
  if (item.perubahan !== null && item.perubahan !== undefined)
    return `${labelPerubahan(item.perubahan, item.satuan)} dibanding ${tanpaRilisTercatat(item.pembanding_label) || "tahun sebelumnya"}`;
  if (item.pembanding_label)
    return `Pembanding ${tanpaRilisTercatat(item.pembanding_label)} belum tersedia`;
  return item.keterangan || "Perbandingan belum tersedia";
};

/* Angka tanpa satuan. Dipakai di tempat yang satuannya sudah tertulis sekali
   di judul — mengulanginya pada tiap kotak tahun hanya menambah panjang teks
   tanpa menambah keterangan. */
export const plainValue = (value, text) =>
  value === null || value === undefined
    ? text || "Belum tersedia"
    : fmt.format(value);

/* Angka sorotan dipecah jadi bilangan dan satuannya supaya keduanya bisa
   diberi ukuran berbeda. Tanpa pemisahan ini "208,21 Juta Rupiah" dan "2,57%"
   memakai ukuran yang sama persis, sehingga kartu bersatuan panjang terbaca
   dua kali lebih besar daripada tetangganya padahal angkanya sepadan. */
export const valueParts = (value, text, unit) =>
  value === null || value === undefined
    ? { number: text || "Belum tersedia", unit: "" }
    : { number: fmt.format(value), unit: satuanRingkas(unit) };

/* Nama indikator kerap membawa ekor satuan — "(%)", "(Rp Juta)" — atau ekor
   periode — "(Semester 1;Semester 2)". Keduanya kini tampil di baris
   keterangan kartu, jadi dibuang dari judul. Akronim seperti "(IBEI)" tidak
   mengandung kata satuan/periode sehingga tetap utuh. Nama di data tidak
   diubah; unggah ulang workbook tidak mengembalikan masalahnya. */
const PERIOD_TAIL = /\s*\((?=[^()]*(?:semester|triwulan|bulanan))[^()]*\)\s*$/i;
const UNIT_TAIL =
  /\s*\((?=[^()]*(?:%|persen|rupiah|juta|miliar|milyar|triliun|ribu|orang|jiwa|tahun|poin|skor|indeks|peringkat|per\s))[^()]*\)\s*$/i;
export const stripUnit = (name) =>
  (name || "").trim().replace(PERIOD_TAIL, "").replace(UNIT_TAIL, "").trim();

/* Judul detail memikul satuan lengkap, termasuk indeks. Bila namanya sudah
   menyebut satuan, rumusan aslinya dipertahankan — "(% PDRB)" menyimpan
   keterangan yang tidak tertampung oleh "%" saja. */
export const indicatorTitle = (name, unit) => {
  const bare = stripUnit(name);
  const asli = (name || "").trim().replace(PERIOD_TAIL, "").trim();
  if (bare !== asli) return asli;
  if (!unit) return bare;
  const suffix =
    satuanRingkas(unit) === "%"
      ? "%"
      : unit.replace(/\s*\(([^()]*)\)/, " $1").trim();
  return `${bare} (${suffix})`;
};

/* Ukuran angka sorotan dipasang untuk angka. Ketika yang tampil justru kalimat
   — "Belum tersedia" — ukuran itu membuatnya berteriak lebih keras daripada
   angka yang benar-benar ada di kartu sebelahnya. Penanda ini dipakai untuk
   menurunkan ukurannya, bukan untuk menyembunyikannya. */
export const hasNumber = (value) => value !== null && value !== undefined;
export const valueTone = (value) => (hasNumber(value) ? "" : " is-empty");

/* Warna pertumbuhan pada kartu tahun: naik hijau, turun merah, datar netral.
   Perlu dicatat bahwa ini mewarnai ARAH ANGKA, bukan baik-buruknya keadaan.
   Pada indikator yang arah baiknya menurun — tingkat kemiskinan, pengangguran,
   rasio gini — kenaikan angka justru kabar buruk tetapi tetap tampil hijau.
   Basis data menyimpan `arah_baik`/`arah_target` bila suatu saat pewarnaan
   ingin diikatkan ke makna, bukan ke arah. */
export const growthTone = (growth) =>
  growth === null || growth === 0
    ? "growth-flat"
    : growth > 0
      ? "growth-up"
      : "growth-down";
/* Format angka animasi: pertahankan satu desimal supaya nilai persen tidak
   kehilangan ketelitian saat dihitung naik. */
export const softNumber = (v) => fmt.format(Number(Number(v).toFixed(1)));

/* Tanggal ISO dari API ditampilkan dalam bentuk lokal yang pendek.
   Dipakai bersama halaman Insight, Validitas, dan ruang kerja admin. */
export const dateText = (value) => {
  if (!value) return "—";
  const parsed = new Date(
    value.includes("T") ? value : value.replace(" ", "T") + "Z",
  );
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
};

/* ---------------------------------------------------------------------------
   Daftar bernomor yang telanjur ditulis memanjang
   ---------------------------------------------------------------------------
   Kolom metadata di basis data menyimpan daftar sebagai satu paragraf:
   "1. Penurunan Emisi ...; 2. Produk Domestik ..." atau "a. Sangat pendek ...
   b. Pendek ...". Dibiarkan apa adanya, penomorannya tenggelam di tengah
   kalimat dan pembaca harus memburu angkanya sendiri.

   Penandanya dikenali dengan syarat ketat supaya kalimat biasa tidak ikut
   terpotong: penanda harus BERURUTAN mulai dari 1 atau a. Tanpa syarat itu,
   "Nomor : 1995/MENKES/SK/XII/2010." atau "standar WHO 2005. Data tinggi"
   berpeluang terbaca sebagai awal daftar. Kalau syaratnya tidak terpenuhi,
   fungsi ini mengembalikan null dan pemanggilnya menampilkan teks aslinya. */
const LIST_MARK = /(^|[\s;:])((?:\d{1,2}|[a-z])[.)])\s+(?=\S)/g;

const nextMark = (label) => {
  const body = label.slice(0, -1);
  return /^\d+$/.test(body)
    ? String(Number(body) + 1) + label.slice(-1)
    : String.fromCharCode(body.charCodeAt(0) + 1) + label.slice(-1);
};

export const enumeratedParts = (text) => {
  const raw = (text || "").toString().trim();
  if (!raw) return null;

  const found = [];
  for (const match of raw.matchAll(LIST_MARK)) {
    const label = match[2];
    found.push({
      label,
      at: match.index + match[1].length,
      after: match.index + match[0].length,
    });
  }

  /* Rantai terpanjang yang benar-benar berurutan. Penanda yang tidak menyambung
     — "2010." di tengah kalimat — dilewati begitu saja. */
  let chain = [];
  for (let i = 0; i < found.length; i++) {
    if (!/^(1|a)[.)]$/.test(found[i].label)) continue;
    const run = [found[i]];
    for (let j = i + 1; j < found.length; j++) {
      if (found[j].label === nextMark(run[run.length - 1].label))
        run.push(found[j]);
    }
    if (run.length > chain.length) chain = run;
  }
  if (chain.length < 2) return null;

  const lead = raw.slice(0, chain[0].at).trim();
  const items = chain.map((mark, i) => ({
    label: mark.label.slice(0, -1),
    text: raw
      .slice(mark.after, i + 1 < chain.length ? chain[i + 1].at : raw.length)
      .trim()
      .replace(/[;,]$/, ""),
  }));
  return { lead, items };
};
