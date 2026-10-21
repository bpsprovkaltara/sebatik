import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useState,
} from "react";
import { Inbox, Info, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../ui/empty";
import { WorkspacePanel } from "../layout/WorkspacePanel";
import { Combobox } from "../ui/combobox";
import { Field, FieldLabel } from "../ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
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
  buatIndikatorAdmin,
  daftarIndikatorAdmin,
  detailIndikatorAdmin,
  hapusIndikatorAdmin,
  opsiFormIndikatorAdmin,
  perbaruiIndikatorAdmin,
} from "../../api/endpoints";

function IndicatorField({ label, wide = false, children }) {
  const id = useId();
  const control =
    isValidElement(children) &&
    (children.type === "input" ||
      children.type === "textarea" ||
      children.type === Combobox);
  return (
    <Field className={`indicator-field${wide ? " indicator-field-wide" : ""}`}>
      <FieldLabel htmlFor={control ? id : undefined}>{label}</FieldLabel>
      {control ? cloneElement(children, { id }) : children}
    </Field>
  );
}

const FIELD_TERSEMBUNYI = [
  ["nama_asli", "nama_asli"],
  ["status_rpjmd", "status_rpjmd"],
  ["kode_sdgs", "kode_sdgs"],
  ["link_metadata", "link_metadata"],
  ["link_publikasi", "link_publikasi"],
  ["link_data", "link_data"],
  ["kl_pengampu", "kl_pengampu"],
];

const PERIODISITAS = [
  ["TAHUNAN", "Tahunan"],
  ["SEMESTERAN", "Semesteran"],
  ["TRIWULANAN", "Triwulanan"],
  ["BULANAN", "Bulanan"],
];
// Bulanan tidak memakai bulan rilis: urutannya sudah nama bulan.
const JUMLAH_BULAN_RILIS = { TAHUNAN: 1, SEMESTERAN: 2, TRIWULANAN: 4 };
const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/* Nilai kosong tetap ditawarkan sebagai "—" pada bulan rilis: kolomnya
   opsional, dan tiap slot harus bisa dikosongkan kembali. */
const OPSI_BULAN_RILIS = [
  { value: "", label: "—" },
  ...NAMA_BULAN.map((nama, b) => ({ value: String(b + 1), label: nama })),
];
const OPSI_KATEGORI = [
  { value: "ISV", label: "ISV" },
  { value: "IUP", label: "IUP" },
];
const OPSI_PERIODISITAS = [
  { value: "", label: "Belum ditetapkan (tahunan)" },
  ...PERIODISITAS.map(([nilai, label]) => ({ value: nilai, label })),
];

/* Bulan rilis opsional per periode. Kosong semua berarti label memakai urutan
   ("Semester 1"); terisi berarti label memakai nama bulan saja ("Maret"). */
function BulanRilis({ periodisitas, awal }) {
  const jumlah = JUMLAH_BULAN_RILIS[periodisitas] || 0;
  if (!jumlah) return null;
  const cocok = Array.isArray(awal) && awal.length === jumlah ? awal : [];
  return (
    <IndicatorField
      label={
        jumlah === 1
          ? "Bulan rilis (opsional)"
          : "Bulan rilis per periode (opsional)"
      }
      wide
    >
      <div className="form-pair">
        {Array.from({ length: jumlah }, (_, i) => (
          <Combobox
            key={`${periodisitas}-${i}`}
            name="bulan_rilis_bagian"
            defaultValue={cocok[i] ? String(cocok[i]) : ""}
            options={OPSI_BULAN_RILIS}
            ariaLabel={`Bulan rilis periode ${i + 1}`}
            placeholder="—"
          />
        ))}
      </div>
    </IndicatorField>
  );
}

function NilaiLamaTersembunyi({ editing }) {
  if (!editing) return null;
  return (
    <>
      {FIELD_TERSEMBUNYI.map(([name, key]) => (
        <input
          key={name}
          type="hidden"
          name={name}
          value={editing[key] || ""}
          readOnly
        />
      ))}
      <input
        type="hidden"
        name="nama_di_buku1"
        value={editing.metadata?.nama_di_buku1 || ""}
        readOnly
      />
      <input
        type="hidden"
        name="halaman_sumber"
        value={editing.metadata?.halaman_sumber || ""}
        readOnly
      />
    </>
  );
}

/* FastAPI membalas 422 dengan `detail` berupa DAFTAR objek galat
   ({loc, msg, type}), bukan kalimat. Merendernya apa adanya membuat React
   melempar "Objects are not valid as a React child" dan seluruh halaman
   admin berubah jadi layar putih — jadi setiap galat diratakan jadi teks
   di satu tempat ini. */
export function pesanGalat(error, cadangan) {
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

/* Form gabungan create+edit: dikunci dengan `key` (lihat pemakaian di bawah)
   supaya React membuat instance <form> baru tiap kali baris yang diedit
   berganti atau berpindah ke mode "tambah baru" — cara termurah untuk
   mereset isian tak-terkendali (uncontrolled) tanpa useEffect sinkronisasi. */
function FormIndikator({ editing, options, onCancel, onSaved, onError }) {
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);
  const [periodisitas, setPeriodisitas] = useState(editing?.periodisitas || "");

  const submit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    /* Combobox tidak ikut validasi bawaan browser, jadi kolom wajibnya
       diperiksa di sini — bukan diserahkan ke `required` yang tak berlaku
       pada input hidden. */
    if (!form.get("kelompok") || !form.get("kelompok_makro")) {
      onError("Kelompok / pilar dan kelompok makro wajib dipilih");
      return;
    }
    // Bulan rilis dikirim sebagai satu teks "3,9"; sebagian terisi tidak sah.
    const bagian = form.getAll("bulan_rilis_bagian").filter(Boolean);
    form.delete("bulan_rilis_bagian");
    const jumlah = JUMLAH_BULAN_RILIS[form.get("periodisitas")] || 0;
    if (bagian.length && bagian.length !== jumlah) {
      onError("Isi semua bulan rilis atau kosongkan semuanya");
      return;
    }
    form.set("bulan_rilis", bagian.join(","));
    setSaving(true);
    try {
      if (isEdit) await perbaruiIndikatorAdmin(editing.id_indikator, form);
      else await buatIndikatorAdmin(form);
      onSaved();
    } catch (error) {
      onError(pesanGalat(error, "Gagal menyimpan indikator"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="indicator-form"
      data-uji="form-indikator"
      onSubmit={submit}
    >
      <header className="indicator-form-head">
        <div>
          <span className="indicator-form-eyebrow">Form indikator</span>
          <h3>
            {isEdit ? `Edit ${editing.id_indikator}` : "Tambah indikator baru"}
          </h3>
          <p>Lengkapi informasi utama. Kolom bertanda wajib harus diisi.</p>
        </div>
        <ShieldCheck size={24} aria-hidden="true" />
      </header>

      <NilaiLamaTersembunyi editing={editing} />

      <fieldset className="indicator-form-section">
        <legend>Identitas &amp; klasifikasi</legend>
        <div className="indicator-form-grid">
          {/* Saat edit, kategori/nomor dikirim sebagai input hidden, bukan
            disabled: input disabled tidak ikut masuk FormData sama sekali,
            sedangkan backend mewajibkan keduanya untuk memverifikasi bahwa
            id_indikator (primary key) tetap konsisten. */}
          {isEdit ? (
            <div className="indicator-field indicator-field-wide">
              <input
                type="hidden"
                name="kategori"
                value={editing.kategori}
                readOnly
              />
              <input
                type="hidden"
                name="nomor"
                value={editing.nomor}
                readOnly
              />
              <span>Identitas indikator</span>
              <span className="locked-field">
                {editing.id_indikator} · {editing.kategori}
              </span>
            </div>
          ) : (
            <>
              <IndicatorField label="ID indikator *">
                <input
                  name="id_indikator"
                  placeholder="Contoh: ISV-087"
                  required
                  defaultValue=""
                />
              </IndicatorField>
              <IndicatorField label="Kategori *">
                <Combobox
                  name="kategori"
                  defaultValue="ISV"
                  options={OPSI_KATEGORI}
                  ariaLabel="Kategori indikator"
                />
              </IndicatorField>
              <IndicatorField label="Nomor urut *">
                <input
                  name="nomor"
                  type="number"
                  min="1"
                  placeholder="87"
                  required
                />
              </IndicatorField>
            </>
          )}
          <IndicatorField label="Nama indikator *" wide>
            <input
              name="nama_indikator"
              required
              defaultValue={editing?.nama_indikator || ""}
            />
          </IndicatorField>
          <IndicatorField label="Kode indikator">
            <input
              name="kode_indikator"
              defaultValue={editing?.kode_indikator || ""}
            />
          </IndicatorField>
          <IndicatorField label="Kelompok / pilar *">
            <Combobox
              name="kelompok"
              defaultValue={editing?.kelompok || ""}
              options={(options.kelompok || []).map((item) => ({
                value: item,
                label: item,
              }))}
              ariaLabel="Kelompok / pilar"
              placeholder="Pilih kelompok / pilar"
            />
          </IndicatorField>
          <IndicatorField label="Kelompok makro *">
            <Combobox
              name="kelompok_makro"
              defaultValue={editing?.kelompok_makro || ""}
              options={(options.kelompok_makro || []).map((item) => ({
                value: item,
                label: item,
              }))}
              ariaLabel="Kelompok makro"
              placeholder="Pilih kelompok makro"
            />
          </IndicatorField>
          <IndicatorField label="Arah pembangunan (ISV)">
            <input
              name="arah_pembangunan"
              defaultValue={editing?.arah_pembangunan || ""}
            />
          </IndicatorField>
          <IndicatorField label="Arah Indonesia Emas (IUP)">
            <input name="arah_ie" defaultValue={editing?.arah_ie || ""} />
          </IndicatorField>
          <IndicatorField label="Sasaran visi">
            <input
              name="sasaran_visi"
              defaultValue={editing?.sasaran_visi || ""}
            />
          </IndicatorField>
          <IndicatorField label="Misi / agenda">
            <input
              name="misi_agenda"
              defaultValue={editing?.misi_agenda || ""}
            />
          </IndicatorField>
          <IndicatorField label="Indikator induk">
            <input
              name="indikator_induk"
              defaultValue={editing?.indikator_induk || ""}
            />
          </IndicatorField>
          <IndicatorField label="Satuan">
            <input
              name="satuan"
              placeholder="Contoh: Persen (%)"
              defaultValue={editing?.satuan || ""}
            />
          </IndicatorField>
          <IndicatorField label="Periodisitas rilis">
            <Combobox
              name="periodisitas"
              value={periodisitas}
              onChange={setPeriodisitas}
              options={OPSI_PERIODISITAS}
              ariaLabel="Periodisitas rilis"
            />
          </IndicatorField>
          <BulanRilis periodisitas={periodisitas} awal={editing?.bulan_rilis} />
          <label className="indicator-toggle indicator-field-wide">
            <input
              type="checkbox"
              name="is_proxy"
              defaultChecked={editing?.is_proxy || false}
            />
            <span className="indicator-toggle-box" aria-hidden="true" />
            <span>
              <b>Indikator proxy</b>
              <small>
                Aktifkan jika indikator ini menggunakan indikator pengganti.
              </small>
            </span>
          </label>
          <IndicatorField label="Nama indikator proxy" wide>
            <input
              name="nama_proxy"
              placeholder="Isi bila indikator proxy diaktifkan"
              defaultValue={editing?.nama_proxy || ""}
            />
          </IndicatorField>
        </div>
      </fieldset>

      <fieldset className="indicator-form-section">
        <legend>Kepemilikan &amp; ketersediaan</legend>
        <div className="indicator-form-grid">
          <IndicatorField label="Penghasil indikator">
            <input name="penghasil" defaultValue={editing?.penghasil || ""} />
          </IndicatorField>
          <IndicatorField label="OPD pengampu (Kaltara)">
            <input
              name="opd_pengampu"
              defaultValue={editing?.opd_pengampu || ""}
            />
          </IndicatorField>
          <IndicatorField label="Tim PJK">
            <input name="tim_pjk" defaultValue={editing?.tim_pjk || ""} />
          </IndicatorField>
          <IndicatorField label="Sumber data">
            <input
              name="sumber_data"
              defaultValue={editing?.sumber_data || ""}
            />
          </IndicatorField>
          <IndicatorField label="Frekuensi">
            <input name="frekuensi" defaultValue={editing?.frekuensi || ""} />
          </IndicatorField>
          <IndicatorField label="Status ketersediaan">
            <input
              name="status_ketersediaan"
              defaultValue={editing?.status_ketersediaan || ""}
            />
          </IndicatorField>
          <IndicatorField label="Status metadata">
            <input
              name="status_metadata"
              defaultValue={editing?.status_metadata || ""}
            />
          </IndicatorField>
          <IndicatorField label="Periode data">
            <input
              name="periode_data"
              defaultValue={editing?.periode_data || ""}
            />
          </IndicatorField>
          <IndicatorField label="Tahun data terakhir">
            <input
              name="tahun_terakhir"
              type="number"
              defaultValue={editing?.tahun_terakhir || ""}
            />
          </IndicatorField>
          <IndicatorField label="Catatan teknis" wide>
            <textarea
              name="catatan_teknis"
              defaultValue={editing?.catatan_teknis || ""}
            />
          </IndicatorField>
        </div>
      </fieldset>

      <fieldset className="indicator-form-section">
        <legend>Metadata &amp; definisi</legend>
        <div className="indicator-form-grid">
          <IndicatorField label="Definisi" wide>
            <textarea
              name="definisi"
              defaultValue={editing?.metadata?.definisi || ""}
            />
          </IndicatorField>
          <IndicatorField label="Interpretasi" wide>
            <textarea
              name="interpretasi"
              defaultValue={editing?.metadata?.interpretasi || ""}
            />
          </IndicatorField>
          <IndicatorField label="Rumus dan keterangan notasi" wide>
            <textarea
              name="rumus"
              defaultValue={editing?.metadata?.rumus || ""}
            />
          </IndicatorField>
          <IndicatorField label="Rumus perhitungan mentah" wide>
            <textarea
              name="rumus_mentah"
              defaultValue={editing?.metadata?.rumus_mentah || ""}
            />
          </IndicatorField>
          <IndicatorField label="Rumus LaTeX">
            <input
              name="rumus_latex"
              defaultValue={editing?.metadata?.rumus_latex || ""}
            />
          </IndicatorField>
          <IndicatorField label="Sumber metadata">
            <input
              name="sumber_metadata"
              defaultValue={editing?.metadata?.sumber_metadata || ""}
            />
          </IndicatorField>
        </div>
        <div className="manual-verification">
          <Info size={20} aria-hidden="true" />
          <div>
            <label className="indicator-toggle">
              <input
                type="checkbox"
                name="perlu_verifikasi_manual"
                defaultChecked={
                  editing?.metadata?.perlu_verifikasi_manual || false
                }
              />
              <span className="indicator-toggle-box" aria-hidden="true" />
              <span>
                <b>Perlu verifikasi manual</b>
              </span>
            </label>
            <p>
              Tandai bila definisi, sumber, atau rumus belum diperiksa petugas
              dan belum boleh dianggap metadata final.
            </p>
          </div>
        </div>
      </fieldset>

      <div className="indicator-form-actions">
        <button
          className="indicator-cancel"
          type="button"
          onClick={onCancel}
          disabled={saving}
        >
          Batal
        </button>
        <button className="indicator-save" type="submit" disabled={saving}>
          {saving ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </form>
  );
}

export function IndikatorManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [options, setOptions] = useState({ kelompok: [], kelompok_makro: [] });
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [result, formOptions] = await Promise.all([
        daftarIndikatorAdmin({ page_size: 200 }),
        opsiFormIndikatorAdmin(),
      ]);
      setRows(result.data);
      setOptions(formOptions);
    } catch (error) {
      setMessage(pesanGalat(error, "Gagal memuat daftar indikator"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEdit = async (row) => {
    try {
      const detail = await detailIndikatorAdmin(row.id_indikator);
      setEditing(detail);
      setCreating(false);
    } catch (error) {
      setMessage(pesanGalat(error, "Gagal memuat detail indikator"));
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    const row = pendingDelete;
    setDeleting(true);
    try {
      // Backend hanya menerima penghapusan yang membawa persetujuan eksplisit.
      await hapusIndikatorAdmin(row.id_indikator, true);
      setMessage(`Indikator ${row.id_indikator} dihapus.`);
      setPendingDelete(null);
      load();
    } catch (error) {
      setMessage(pesanGalat(error, "Gagal menghapus indikator"));
    } finally {
      setDeleting(false);
    }
  };

  const closeForm = () => {
    setEditing(null);
    setCreating(false);
  };

  const saved = () => {
    setMessage(
      editing
        ? `Indikator ${editing.id_indikator} diperbarui.`
        : "Indikator baru ditambahkan.",
    );
    closeForm();
    load();
  };

  return (
    <WorkspacePanel
      delay={40}
      kicker="Manajemen indikator"
      title="Daftar indikator"
      desc="Buat, ubah, atau hapus indikator dan metadatanya."
      actions={
        <button
          className="indicator-add-button"
          data-uji="tombol-tambah"
          onClick={() => {
            setCreating(true);
            setEditing(null);
          }}
        >
          <Plus size={16} /> Tambah indikator
        </button>
      }
    >
      {message && <p className="form-hint">{message}</p>}

      {(creating || editing) && (
        <FormIndikator
          editing={editing}
          options={options}
          key={editing ? editing.id_indikator : "baru"}
          onCancel={closeForm}
          onSaved={saved}
          onError={setMessage}
        />
      )}

      {loading ? (
        <p>Memuat...</p>
      ) : rows.length ? (
        <div className="overflow-auto overscroll-x-contain">
          <Table className="workspace-table">
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Kelompok</TableHead>
                <TableHead>Status ketersediaan</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id_indikator}>
                  <TableCell>
                    <b>{row.id_indikator}</b>
                  </TableCell>
                  <TableCell>{row.nama_indikator}</TableCell>
                  <TableCell>{row.kategori}</TableCell>
                  <TableCell>{row.kelompok || "—"}</TableCell>
                  <TableCell>{row.status_ketersediaan || "—"}</TableCell>
                  <TableCell>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="indicator-edit-button"
                        data-uji={`edit-${row.id_indikator}`}
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${row.id_indikator}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="indicator-delete-button"
                        data-uji={`hapus-${row.id_indikator}`}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          setPendingDelete(row);
                        }}
                        title="Hapus indikator"
                        aria-label={`Hapus ${row.id_indikator}`}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Empty className="min-h-52 gap-4">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Inbox size={26} />
            </EmptyMedia>
            <EmptyTitle>Belum ada indikator</EmptyTitle>
            <EmptyDescription>
              Tambahkan indikator pertama lewat tombol di atas.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus indikator?</AlertDialogTitle>
            <AlertDialogDescription>
              Indikator <b>{pendingDelete?.id_indikator}</b> —{" "}
              {pendingDelete?.nama_indikator} beserta histori nilai dan usulan
              terkait akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="indicator-confirm-delete"
              onClick={(event) => {
                event.preventDefault();
                remove();
              }}
              disabled={deleting}
            >
              {deleting ? "Menghapus..." : "Ya, hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </WorkspacePanel>
  );
}
