import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, Inbox, Upload } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../ui/empty";
import { Alert, AlertDescription } from "../ui/alert";
import { Button } from "../ui/button";
import { WorkspacePanel } from "../layout/WorkspacePanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Checkbox } from "../ui/checkbox";
import { ScrollArea } from "../ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import {
  berkasBuktiMassal,
  buktiUsulanMassal,
  daftarUsulanMassal,
  detailUsulanMassal,
  unduhTemplateMassal,
  unggahUsulanMassal,
  verifikasiUsulanMassal,
} from "../../api/endpoints";
import { dateText } from "../../lib/format";

/* Satu berkas "Pemenuhan Data" berisi ~86 baris × belasan kolom. Merender
   seluruh diff membuat panel admin tersendat tanpa menambah informasi. */
const BATAS_BARIS = 100;

/* Pemenuhan Data adalah berkas kab/kota. Operator provinsi mengirim angkanya
   lewat input satuan supaya tetap tercatat sebagai usulan terverifikasi. */
const KODE_PROVINSI = "65";

const angka = (nilai) =>
  nilai === null || nilai === undefined ? "Belum tersedia" : nilai;

/* Galat 422 FastAPI bisa berupa daftar objek; merendernya apa adanya melempar
   "Objects are not valid as a React child". */
export function pesanGalatMassal(error, cadangan) {
  const detail = error?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail)) {
    const teks = detail
      .map((item) => (typeof item === "string" ? item : item?.msg))
      .filter(Boolean)
      .join("; ");
    if (teks) return teks;
  }
  return error?.message || cadangan;
}

function bukaBerkas(blob, namaBerkas) {
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  if (namaBerkas) tautan.download = namaBerkas;
  else tautan.target = "_blank";
  tautan.rel = "noopener noreferrer";
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function TabelDiff({ baris, uji }) {
  const tampil = baris.slice(0, BATAS_BARIS);
  return (
    <div data-uji={uji}>
      <Table className="workspace-table">
        <TableHeader>
          <TableRow>
            <TableHead>Indikator</TableHead>
            <TableHead className="numeric-cell">Tahun</TableHead>
            <TableHead>Jenis</TableHead>
            <TableHead className="numeric-cell">Lama</TableHead>
            <TableHead className="numeric-cell">Baru</TableHead>
            <TableHead>Asal nilai lama</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tampil.map((item) => (
            <TableRow key={`${item.id}-${item.tahun}-${item.jenis}`}>
              <TableCell>
                <b>{item.id}</b>
              </TableCell>
              <TableCell className="numeric-cell">{item.tahun}</TableCell>
              <TableCell>{item.jenis}</TableCell>
              <TableCell className="numeric-cell">{angka(item.lama)}</TableCell>
              <TableCell className="numeric-cell">
                {angka(item.baru ?? item.nilai)}
              </TableCell>
              <TableCell>
                {/* Baris yang sama sekali baru belum punya nilai lama, jadi ia tidak
                    berasal dari mana pun — hanya baris berubah yang punya asal. */}
                {item.asal ? (
                  <span className="indicator-state proxy">{item.asal}</span>
                ) : item.lama === null || item.lama === undefined ? (
                  <small>—</small>
                ) : (
                  <small>master/ETL</small>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {baris.length > tampil.length && (
        <p className="form-hint">
          … dan {baris.length - tampil.length} baris lainnya
        </p>
      )}
    </div>
  );
}

function RingkasanDiff({ ringkasan, konflik }) {
  if (!ringkasan) return null;
  return (
    <div className="role-counts" data-uji="ringkasan-massal">
      <div>
        <b>{ringkasan.baris}</b>
        <span>BARIS INDIKATOR</span>
      </div>
      <div>
        <b>{ringkasan.nilai}</b>
        <span>NILAI VALID</span>
      </div>
      <div>
        <b>{ringkasan.berubah}</b>
        <span>NILAI BERUBAH</span>
      </div>
      <div>
        <b>{ringkasan.ketersediaan}</b>
        <span>KETERSEDIAAN</span>
      </div>
      <div>
        <b>{konflik}</b>
        <span>POTENSI KONFLIK</span>
      </div>
    </div>
  );
}

export function ImportMassal({ me, onNotify, onSelesai }) {
  const [riwayat, setRiwayat] = useState([]);
  const [terpilih, setTerpilih] = useState(null);
  const [bukti, setBukti] = useState([]);
  const [sibuk, setSibuk] = useState(false);
  const [keputusan, setKeputusan] = useState("DISETUJUI");
  const [mengakui, setMengakui] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [galatKeputusan, setGalatKeputusan] = useState("");
  const reviewRequest = useRef(0);
  const decisionPending = useRef(false);
  /* Berkas dibaca lewat ref, bukan `new FormData(form)`: input file yang
     `required` membuat submit programatik gagal validasi, dan FormData tidak
     membaca daftar berkas yang dipalsukan di tes. */
  const berkasRef = useRef(null);
  const buktiRef = useRef(null);
  /* Pesan ditahan di dalam panel: notice halaman admin berada jauh di puncak
     halaman yang panjang, dan operator yang sedang melihat panel ini tidak
     akan melihatnya. */
  const [kabar, setKabar] = useState(null);

  const peran = me?.peran;
  const operatorProvinsi =
    peran === "OPERATOR" && me?.wilayah_kode === KODE_PROVINSI;
  const bolehUnggah = peran === "OPERATOR" && !operatorProvinsi;
  const bolehMemutus =
    peran === "VERIFIKATOR" && me?.wilayah_kode === KODE_PROVINSI;

  const lapor = (teks, nada) => {
    setKabar({ teks, nada });
    onNotify?.(teks, nada === "success" ? "success" : "warning");
  };

  const muatRiwayat = async () => {
    try {
      const hasil = await daftarUsulanMassal();
      setRiwayat(hasil.data || []);
    } catch {
      /* Riwayat hanya pelengkap; kegagalannya tidak boleh menutup panel. */
    }
  };

  useEffect(() => {
    muatRiwayat();
  }, []);

  const unduhTemplate = async () => {
    try {
      const response = await unduhTemplateMassal();
      if (!response.ok) {
        lapor("Template tidak dapat diunduh.", "warning");
        return;
      }
      bukaBerkas(
        await response.blob(),
        `pemenuhan-${me?.wilayah_kode || "wilayah"}.xlsx`,
      );
    } catch (error) {
      lapor(pesanGalatMassal(error, "Template tidak dapat diunduh"), "warning");
    }
  };

  const kirim = async (event) => {
    event.preventDefault();
    const berkas = berkasRef.current?.files?.[0];
    const lampiran = Array.from(buktiRef.current?.files || []);
    if (!berkas) {
      lapor("Pilih berkas .xlsx lebih dulu.", "warning");
      return;
    }
    if (!lampiran.length) {
      lapor("Bukti pendukung wajib dilampirkan.", "warning");
      return;
    }
    const form = new FormData();
    form.set("berkas", berkas);
    lampiran.forEach((file) => form.append("bukti", file));
    setSibuk(true);
    setKabar(null);
    try {
      const hasil = await unggahUsulanMassal(form);
      lapor(
        `Berkas terkirim sebagai batch #${hasil.id}; menunggu verifikasi.`,
        "success",
      );
      if (berkasRef.current) berkasRef.current.value = "";
      if (buktiRef.current) buktiRef.current.value = "";
      await muatRiwayat();
      onSelesai?.();
    } catch (error) {
      lapor(pesanGalatMassal(error, "Unggahan massal gagal"), "warning");
    } finally {
      setSibuk(false);
    }
  };

  const bukaDetail = async (baris) => {
    if (decisionPending.current) return;
    const requestId = ++reviewRequest.current;
    setTerpilih(null);
    setBukti([]);
    setKeputusan("DISETUJUI");
    setMengakui(false);
    setAlasan("");
    setGalatKeputusan("");
    setKabar(null);
    try {
      const [detail, daftar] = await Promise.all([
        detailUsulanMassal(baris.id),
        buktiUsulanMassal(baris.id),
      ]);
      if (requestId === reviewRequest.current) {
        setTerpilih(detail);
        setBukti(daftar.data || []);
      }
    } catch (error) {
      lapor(pesanGalatMassal(error, "Pratinjau batch gagal dimuat"), "warning");
    }
  };

  const unduhBukti = async (file) => {
    try {
      const response = await berkasBuktiMassal(terpilih.id, file.id);
      if (!response.ok) {
        lapor("File bukti tidak dapat dibuka.", "warning");
        return;
      }
      bukaBerkas(await response.blob());
    } catch {
      lapor("File bukti tidak dapat dibuka.", "warning");
    }
  };

  const tutupTinjauan = () => {
    if (sibuk || decisionPending.current) return;
    reviewRequest.current += 1;
    setTerpilih(null);
    setBukti([]);
  };

  const putuskan = async (keputusan) => {
    if (!terpilih || sibuk || decisionPending.current) return;
    if (keputusan === "DISETUJUI" && !mengakui) return;
    if (keputusan === "DITOLAK" && !alasan.trim()) return;
    decisionPending.current = true;
    setGalatKeputusan("");
    const body = new FormData();
    body.set("keputusan", keputusan);
    if (keputusan === "DITOLAK") body.set("alasan", alasan.trim());
    setSibuk(true);
    try {
      const hasil = await verifikasiUsulanMassal(terpilih.id, body);
      lapor(`Batch #${terpilih.id} ${hasil.status.toLowerCase()}.`, "success");
      setTerpilih(null);
      setBukti([]);
      await muatRiwayat();
      onSelesai?.();
    } catch (error) {
      const pesan = pesanGalatMassal(error, "Keputusan batch gagal");
      setGalatKeputusan(pesan);
      lapor(pesan, "warning");
    } finally {
      setSibuk(false);
      decisionPending.current = false;
    }
  };

  const antrean = bolehMemutus
    ? riwayat.filter((baris) => baris.status === "MENUNGGU_VERIFIKASI")
    : riwayat;

  return (
    <WorkspacePanel
      delay={40}
      kicker="Import massal"
      title="Berkas Pemenuhan Data per wilayah"
      desc={
        bolehUnggah
          ? "Unduh template wilayah Anda, isi realisasi dan target, lalu unggah bersama bukti pendukung."
          : bolehMemutus
            ? "Satu berkas diputuskan sekali: periksa pratinjau perubahan sebelum menyetujui."
            : "Pemenuhan Data massal hanya tersedia untuk operator kabupaten/kota."
      }
    >
      {kabar && (
        <p
          className={`unggah-kabar ${kabar.nada}`}
          data-uji="kabar-massal"
          role="status"
        >
          {kabar.teks}
        </p>
      )}

      {operatorProvinsi && (
        <p className="form-hint" data-uji="massal-khusus-kabkota">
          Import massal khusus kabupaten/kota. Angka provinsi dikirim lewat
          Input satuan agar tetap tercatat sebagai usulan terverifikasi.
        </p>
      )}

      {bolehUnggah && (
        <>
          <button
            type="button"
            className="unggah-tombol"
            data-uji="tombol-template"
            onClick={unduhTemplate}
          >
            <Download size={16} aria-hidden="true" />
            Unduh template wilayah
          </button>

          <form className="unggah-form" data-uji="form-massal" onSubmit={kirim}>
            <label className="unggah-berkas">
              <span>Berkas Pemenuhan Data (.xlsx)</span>
              <input
                ref={berkasRef}
                data-uji="input-berkas-massal"
                type="file"
                name="berkas"
                accept=".xlsx"
                required
              />
            </label>
            <label className="file-field">
              <span>Bukti pendukung wajib</span>
              <input
                ref={buktiRef}
                data-uji="input-bukti-massal"
                type="file"
                name="bukti"
                accept=".pdf,.jpg,.jpeg,.png,.xlsx"
                multiple
                required
              />
              <small>
                Surat, publikasi, atau dokumen sumber angka. Maksimal 10
                MB/file.
              </small>
            </label>
            <button
              className="unggah-tombol"
              data-uji="tombol-kirim-massal"
              disabled={sibuk}
            >
              <Upload size={16} aria-hidden="true" />
              {sibuk ? "Mengirim…" : "Kirim untuk diverifikasi"}
            </button>
          </form>
        </>
      )}

      <Dialog
        open={Boolean(terpilih)}
        onOpenChange={(open) => {
          if (!open) tutupTinjauan();
        }}
      >
        <DialogContent
          className="portal-review-dialog !max-w-[900px]"
          onEscapeKeyDown={(event) => {
            if (sibuk) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (sibuk) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Pratinjau batch #{terpilih?.id}</DialogTitle>
            <DialogDescription>
              {terpilih?.nama_file_asli} · wilayah {terpilih?.wilayah_kode}
            </DialogDescription>
          </DialogHeader>
          {terpilih && (
            <ScrollArea
              className="unggah-diff portal-review-scroll"
              data-uji="pratinjau-massal"
            >
              <RingkasanDiff
                ringkasan={terpilih.diff?.ringkasan}
                konflik={
                  terpilih.diff?.nilai_berubah?.filter((baris) =>
                    baris.asal?.startsWith("usulan#"),
                  ).length || 0
                }
              />
              <p className="form-hint">
                Potensi konflik adalah nilai berubah yang sebelumnya berasal
                dari usulan lain. Periksa asalnya sebelum memutus berkas.
              </p>

              {terpilih.diff?.nilai_berubah?.length > 0 && (
                <>
                  <h4>Nilai yang akan berubah</h4>
                  <TabelDiff
                    baris={terpilih.diff.nilai_berubah}
                    uji="tabel-massal-berubah"
                  />
                </>
              )}
              {terpilih.diff?.nilai_baru?.length > 0 && (
                <>
                  <h4>Nilai baru</h4>
                  <TabelDiff
                    baris={terpilih.diff.nilai_baru}
                    uji="tabel-massal-baru"
                  />
                </>
              )}

              {bukti.length > 0 ? (
                <div className="row-actions" data-uji="bukti-massal">
                  {bukti.map((file) => (
                    <button
                      className="evidence-file"
                      key={file.id}
                      type="button"
                      onClick={() => unduhBukti(file)}
                    >
                      {file.nama_file}
                    </button>
                  ))}
                </div>
              ) : (
                <p>Belum ada bukti pendukung.</p>
              )}

              {bolehMemutus && terpilih.status === "MENUNGGU_VERIFIKASI" && (
                <>
                  <fieldset className="portal-review-decision">
                    <legend>Keputusan</legend>
                    <label>
                      <input
                        type="radio"
                        name="keputusan-massal"
                        checked={keputusan === "DISETUJUI"}
                        onChange={() => setKeputusan("DISETUJUI")}
                      />{" "}
                      Setujui
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="keputusan-massal"
                        checked={keputusan === "DITOLAK"}
                        onChange={() => setKeputusan("DITOLAK")}
                      />{" "}
                      Tolak
                    </label>
                  </fieldset>
                  {keputusan === "DISETUJUI" ? (
                    <label className="portal-review-ack">
                      <Checkbox
                        checked={mengakui}
                        onCheckedChange={(value) => setMengakui(value === true)}
                      />{" "}
                      Saya telah memeriksa diff dan bukti seluruh berkas.
                    </label>
                  ) : (
                    <label className="portal-review-reason">
                      Alasan penolakan
                      <textarea
                        value={alasan}
                        onChange={(event) => setAlasan(event.target.value)}
                        required
                      />
                    </label>
                  )}
                </>
              )}
            </ScrollArea>
          )}
          {galatKeputusan && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{galatKeputusan}</AlertDescription>
            </Alert>
          )}
          <DialogFooter className="portal-review-actions">
            <Button
              type="button"
              variant="outline"
              onClick={tutupTinjauan}
              disabled={sibuk}
            >
              Tutup
            </Button>
            {bolehMemutus && terpilih?.status === "MENUNGGU_VERIFIKASI" && (
              <Button
                type="button"
                data-uji={
                  keputusan === "DISETUJUI"
                    ? "tombol-setujui-massal"
                    : "tombol-tolak-massal"
                }
                onClick={() => putuskan(keputusan)}
                disabled={
                  sibuk ||
                  (keputusan === "DISETUJUI" ? !mengakui : !alasan.trim())
                }
              >
                {sibuk
                  ? "Menyimpan…"
                  : keputusan === "DISETUJUI"
                    ? "Setujui seluruh berkas"
                    : "Tolak berkas"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <h4 className="unggah-riwayat">
        {bolehMemutus ? "Antrean batch" : "Riwayat batch"}
      </h4>
      {antrean.length ? (
        <div>
          <Table className="workspace-table">
            <TableHeader>
              <TableRow>
                <TableHead>Berkas</TableHead>
                <TableHead>Wilayah</TableHead>
                <TableHead>Diunggah</TableHead>
                <TableHead>Isi</TableHead>
                <TableHead>Status</TableHead>
                {bolehMemutus && <TableHead>Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {antrean.map((baris) => (
                <TableRow key={baris.id} data-uji={`batch-${baris.id}`}>
                  <TableCell>
                    <FileSpreadsheet size={14} /> {baris.nama_file_asli}
                    <small>
                      Batch #{baris.id} · {baris.jumlah_bukti} bukti ·{" "}
                      {baris.oleh || "sistem"}
                    </small>
                  </TableCell>
                  <TableCell>{baris.wilayah_kode}</TableCell>
                  <TableCell>{dateText(baris.diunggah_pada)}</TableCell>
                  <TableCell>
                    {baris.ringkasan
                      ? `${baris.ringkasan.nilai} nilai · ${baris.ringkasan.berubah} berubah`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`submission-status ${baris.status.toLowerCase()}`}
                    >
                      {baris.status.replaceAll("_", " ")}
                    </span>
                    {baris.alasan_penolakan && (
                      <small>Alasan: {baris.alasan_penolakan}</small>
                    )}
                  </TableCell>
                  {bolehMemutus && (
                    <TableCell>
                      <button
                        type="button"
                        data-uji="lihat-batch"
                        onClick={() => bukaDetail(baris)}
                      >
                        Lihat pratinjau
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Empty className="min-h-40 gap-3 p-4">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Inbox size={20} />
            </EmptyMedia>
            <EmptyTitle>Belum ada berkas massal</EmptyTitle>
            <EmptyDescription>
              Berkas Pemenuhan Data yang dikirim operator akan tampil di sini.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </WorkspacePanel>
  );
}
