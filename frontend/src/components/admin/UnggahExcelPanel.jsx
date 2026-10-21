import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, Inbox, ShieldCheck, Upload } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { WorkspacePanel } from "../layout/WorkspacePanel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import {
  pratinjauUnggahan,
  riwayatUnggahan,
  setujuiUnggahan,
  tolakUnggahan,
} from "../../api/endpoints";
import { dateText } from "../../lib/format";

/* Diff penuh bisa ratusan baris; merender semuanya membuat halaman admin
   tersendat tanpa menambah informasi yang berguna. */
const BATAS_BARIS = 200;

/* Pratinjau sudah tercatat di server sebagai unggahan menunggu. Batal tanpa
   menolaknya di server meninggalkan unggahan yang menggantung selamanya. */
const ALASAN_BATAL = "Dibatalkan admin saat pratinjau";

/* Galat 422 FastAPI berupa DAFTAR objek, bukan kalimat. Merendernya apa adanya
   melempar "Objects are not valid as a React child". */
export function pesanGalatUnggah(error, cadangan) {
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

const angka = (nilai) =>
  nilai === null || nilai === undefined ? "Belum tersedia" : nilai;

/* Log butuh jam, bukan sekadar tanggal: satu berkas bisa diunggah dan
   diterapkan pada hari yang sama. */
function waktuTeks(nilai) {
  if (!nilai) return "—";
  const waktu = new Date(nilai);
  if (Number.isNaN(waktu.getTime())) return dateText(nilai);
  return `${dateText(nilai)} ${waktu.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
}

function TabelNilai({ baris, konflik = false, uji }) {
  const tampil = baris.slice(0, BATAS_BARIS);
  return (
    <div className="overflow-auto overscroll-x-contain" data-uji={uji}>
      <Table className="workspace-table">
        <TableHeader>
          <TableRow>
            <TableHead>Indikator</TableHead>
            <TableHead className="numeric-cell">Tahun</TableHead>
            <TableHead>Jenis</TableHead>
            <TableHead className="numeric-cell">Periode</TableHead>
            <TableHead className="numeric-cell">Lama</TableHead>
            <TableHead className="numeric-cell">Baru</TableHead>
            {konflik && <TableHead>Sumber</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {tampil.map((item) => (
            <TableRow
              key={`${item.id}-${item.tahun}-${item.jenis}-${item.periode ?? "tahunan"}`}
            >
              <TableCell>
                <b>{item.id}</b>
              </TableCell>
              <TableCell className="numeric-cell">{item.tahun}</TableCell>
              <TableCell>{item.jenis}</TableCell>
              <TableCell className="numeric-cell">
                {item.periode ?? "Tahunan"}
              </TableCell>
              <TableCell className="numeric-cell">{angka(item.lama)}</TableCell>
              <TableCell className="numeric-cell">{angka(item.baru)}</TableCell>
              {konflik && (
                <TableCell>
                  <span className="indicator-state proxy">
                    hasil verifikasi #{item.usulan_id}
                  </span>
                </TableCell>
              )}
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

export function UnggahExcelPanel({ onNotify, onSelesai }) {
  const [pratinjau, setPratinjau] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [riwayat, setRiwayat] = useState([]);
  /* Pesan juga ditahan di dalam panel. `onNotify` merender notice di puncak
     halaman admin yang panjang — kalau unggahan gagal, admin yang sedang
     melihat panel ini tidak melihat apa pun dan mengira tombolnya mati. */
  const [kabar, setKabar] = useState(null);
  const inputRef = useRef(null);

  /* Satu pintu pesan: tampil di dalam panel DAN di notice halaman. */
  const lapor = (teks, nada) => {
    setKabar({ teks, nada });
    onNotify?.(teks, nada === "success" ? "success" : "warning");
  };

  const muatRiwayat = async () => {
    try {
      const hasil = await riwayatUnggahan();
      setRiwayat(hasil.data || []);
    } catch {
      /* Riwayat hanya pelengkap; kegagalannya tidak boleh menutup panel. */
    }
  };

  useEffect(() => {
    muatRiwayat();
  }, []);

  const kirimPratinjau = async (event) => {
    event.preventDefault();
    const berkas = inputRef.current?.files?.[0];
    if (!berkas) {
      lapor("Pilih berkas .xlsx lebih dulu.", "warning");
      return;
    }
    const form = new FormData();
    form.set("file", berkas);
    setSibuk(true);
    setKabar(null);
    try {
      const hasil = await pratinjauUnggahan(form);
      setPratinjau(hasil);
    } catch (error) {
      lapor(pesanGalatUnggah(error, "Pratinjau unggahan gagal"), "warning");
    } finally {
      setSibuk(false);
    }
  };

  const setujui = async () => {
    if (!pratinjau || sibuk) return;
    setSibuk(true);
    try {
      await setujuiUnggahan(pratinjau.id);
      lapor("Dataset berhasil dimuat.", "success");
      setPratinjau(null);
      setKonfirmasi(false);
      if (inputRef.current) inputRef.current.value = "";
      muatRiwayat();
      onSelesai?.();
    } catch (error) {
      lapor(pesanGalatUnggah(error, "Persetujuan unggahan gagal"), "warning");
    } finally {
      setSibuk(false);
    }
  };

  const batal = async () => {
    const id = pratinjau?.id;
    setPratinjau(null);
    if (inputRef.current) inputRef.current.value = "";
    if (!id) return;
    try {
      await tolakUnggahan(id, ALASAN_BATAL);
      muatRiwayat();
    } catch (error) {
      lapor(
        pesanGalatUnggah(error, "Pembatalan unggahan gagal dicatat"),
        "warning",
      );
    }
  };

  const diff = pratinjau?.diff;
  const ringkasan = diff?.ringkasan;

  return (
    <WorkspacePanel
      delay={40}
      kicker="Unggah massal"
      title="Unggah Excel indikator"
      desc="Unggah berkas .xlsx basis data indikator, periksa pratinjau, lalu setujui untuk memuatnya."
    >
      {kabar && (
        <p
          className={`unggah-kabar ${kabar.nada}`}
          data-uji="kabar"
          role="status"
        >
          {kabar.teks}
        </p>
      )}

      {!pratinjau && (
        <form
          className="unggah-form"
          data-uji="form-unggah"
          onSubmit={kirimPratinjau}
        >
          <label className="unggah-berkas">
            <span>Berkas Excel (.xlsx)</span>
            <input
              ref={inputRef}
              data-uji="input-berkas"
              type="file"
              name="file"
              accept=".xlsx"
              required
            />
          </label>
          <button
            className="unggah-tombol"
            data-uji="tombol-pratinjau"
            disabled={sibuk}
          >
            <Upload size={16} aria-hidden="true" />
            {sibuk ? "Memproses…" : "Pratinjau"}
          </button>
          <small className="unggah-petunjuk">
            Wajib memuat sheet <b>Basis Data Indikator</b> (86 baris) dan{" "}
            <b>Data Target-Realisasi</b>. Sheet nilai boleh terisi sebagian.
          </small>
        </form>
      )}

      {diff && (
        <div className="unggah-diff" data-uji="pratinjau">
          <div className="role-counts" data-uji="ringkasan">
            <div>
              <b>{diff.indikator_baru.length}</b>
              <span>INDIKATOR BARU</span>
            </div>
            <div>
              <b>{diff.indikator_hilang.length}</b>
              <span>TIDAK ADA DI BERKAS</span>
            </div>
            <div>
              <b>{diff.nilai_berubah.length}</b>
              <span>NILAI BERUBAH</span>
            </div>
            <div>
              <b>{ringkasan?.nilai_dilindungi ?? 0}</b>
              <span>NILAI DILINDUNGI</span>
            </div>
          </div>

          {diff.nilai_berubah.length > 0 && (
            <>
              <h4>Nilai yang akan dimuat</h4>
              <TabelNilai baris={diff.nilai_berubah} uji="tabel-berubah" />
            </>
          )}

          {diff.nilai_konflik.length > 0 && (
            <>
              <h4>
                <ShieldCheck size={16} /> Nilai dilindungi
              </h4>
              <p className="form-hint">
                Baris berikut berasal dari alur verifikasi operator dan{" "}
                <b>tidak</b> akan ditimpa unggahan ini.
              </p>
              <div className="unggah-konflik">
                <TabelNilai
                  baris={diff.nilai_konflik}
                  konflik
                  uji="tabel-konflik"
                />
              </div>
            </>
          )}

          <div className="row-actions">
            <button
              type="button"
              data-uji="tombol-batal"
              onClick={batal}
              disabled={sibuk}
            >
              Batal
            </button>
            <button
              type="button"
              data-uji="tombol-setujui"
              onClick={() => setKonfirmasi(true)}
              disabled={sibuk}
            >
              {sibuk ? "Memuat…" : "Setujui & muat"}
            </button>
          </div>
        </div>
      )}

      <AlertDialog
        open={konfirmasi}
        onOpenChange={(open) => {
          if (!sibuk) setKonfirmasi(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Muat dataset ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Nilai indikator akan diperbarui sesuai pratinjau. Nilai usulan
              yang sudah disetujui tetap dilindungi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sibuk}>Kembali</AlertDialogCancel>
            <AlertDialogAction
              data-uji="konfirmasi-setujui"
              onClick={(event) => {
                event.preventDefault();
                setujui();
              }}
              disabled={sibuk}
            >
              {sibuk ? "Memuat…" : "Ya, muat dataset"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <h4 className="unggah-riwayat">Riwayat unggahan</h4>
      {riwayat.length ? (
        <div className="overflow-auto overscroll-x-contain">
          <Table className="workspace-table">
            <TableHeader>
              <TableRow>
                <TableHead>Berkas</TableHead>
                <TableHead>Diunggah</TableHead>
                <TableHead>Perubahan diterapkan</TableHead>
                <TableHead>Hasil</TableHead>
                <TableHead>Oleh</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {riwayat.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <FileSpreadsheet size={14} /> {item.nama_file_asli}
                  </TableCell>
                  <TableCell>{waktuTeks(item.diunggah_pada)}</TableCell>
                  <TableCell data-uji={`status-unggahan-${item.id}`}>
                    {item.status === "DITOLAK" ? (
                      <span className="unggah-belum">
                        ditolak — {item.alasan_penolakan}
                      </span>
                    ) : item.diterapkan_pada ? (
                      waktuTeks(item.diterapkan_pada)
                    ) : (
                      <span className="unggah-belum">belum diterapkan</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.diterapkan_pada ? (
                      <>
                        {item.nilai_dimuat ?? 0} nilai dimuat
                        {item.nilai_dilindungi
                          ? `, ${item.nilai_dilindungi} dilindungi`
                          : ""}
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{item.oleh || "sistem"}</TableCell>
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
            <EmptyTitle>Belum ada unggahan</EmptyTitle>
            <EmptyDescription>
              Riwayat unggahan Excel akan tampil di sini.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </WorkspacePanel>
  );
}
