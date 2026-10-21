import { RUTE, ke } from "../lib/rute";
import { clearToken, setToken, useToken } from "../auth";
import * as endpoints from "../api/endpoints";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import { WorkspacePanel } from "../components/layout/WorkspacePanel";
import { PortalNotice } from "../components/layout/PortalNotice";
import { Reveal } from "../components/motion/Reveal";
import { SectionHead } from "../components/layout/SectionHead";
import { Combobox } from "../components/ui/combobox";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "../components/ui/field";
import { Input } from "../components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Eye, EyeOff, FileWarning } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { OperatorFlow } from "../components/admin/OperatorFlow";
import { PasswordResetModal } from "../components/admin/PasswordResetModal";
import { IndikatorManager } from "../components/admin/IndikatorManager";
import { ImportMassal } from "../components/admin/ImportMassal";
import { PilihanPeriode } from "../components/admin/PilihanPeriode";
import { SubmissionTable } from "../components/admin/SubmissionTable";
import { SubmissionReviewDialog } from "../components/admin/SubmissionReviewDialog";
import { UnggahExcelPanel } from "../components/admin/UnggahExcelPanel";
import { LoginShell } from "../components/layout/LoginShell";
import { Shell } from "../components/layout/Shell";
import { dateText, keteranganSatuan } from "../lib/format";
import { periodeBelumDipilih } from "../lib/usulan";

const BAGIAN_PERAN = {
  OPERATOR: [
    ["ringkasan", "Ringkasan"],
    ["input-satuan", "Input satuan"],
    ["riwayat", "Riwayat usulan"],
    ["import-massal", "Import massal"],
  ],
  VERIFIKATOR: [
    ["verifikasi-satuan", "Verifikasi satuan"],
    ["verifikasi-massal", "Verifikasi massal"],
  ],
  ADMIN: [
    ["ringkasan", "Ringkasan"],
    ["pengguna", "Pengguna"],
    ["unggah-master", "Unggah master"],
    ["antrean", "Antrean"],
    ["audit", "Audit"],
    ["indikator", "Indikator"],
  ],
};

export default function AdminPage() {
  const location = useLocation();
  const token = useToken();
  const [me, setMe] = useState(null),
    [regions, setRegions] = useState([]),
    [catalog, setCatalog] = useState([]),
    [users, setUsers] = useState([]),
    [submissions, setSubmissions] = useState([]),
    [logs, setLogs] = useState([]),
    [message, setMessage] = useState(""),
    [evidence, setEvidence] = useState(null),
    [review, setReview] = useState(null),
    [accountRole, setAccountRole] = useState("OPERATOR"),
    [messageTone, setMessageTone] = useState("warning"),
    [showPassword, setShowPassword] = useState(false),
    [passwordUser, setPasswordUser] = useState(null),
    [operatorStep, setOperatorStep] = useState(1),
    [submittingValue, setSubmittingValue] = useState(false),
    [buktiNames, setBuktiNames] = useState([]),
    [draft, setDraft] = useState({
      id_indikator: "",
      jenis: "realisasi",
      tahun: new Date().getFullYear(),
      periode: "",
      nilai: "",
      sumber: "",
      catatan: "",
    });
  const reviewRequest = useRef(0);
  const reviewTrigger = useRef(null);
  const decisionPending = useRef(false);

  /* Pesan ruang kerja punya dua nada. `warning` untuk yang perlu dibaca ulang —
     kegagalan, sesi habis, berkas tidak terbuka. `success` untuk tindakan yang
     benar-benar selesai, ditandai centang hijau supaya operator tahu kirimannya
     sudah masuk tanpa harus membaca kalimatnya. */
  const notify = (text, tone = "warning") => {
    setMessage(text);
    setMessageTone(tone);
  };
  const notifyOk = (text) => notify(text, "success");

  const refresh = async () => {
    if (!token) return;
    try {
      const profile = await endpoints.profilSaya();
      setMe(profile);
      /* Akun berbendera ditolak 403 di seluruh rute istimewa. Kalau tetap
         dipanggil, `catch` di bawah akan membacanya sebagai sesi berakhir dan
         login pertama terlihat seperti logout. */
      if (profile.harus_ganti_password) return;
      const [regionData, catalogData] = await Promise.all([
        endpoints.wilayah(),
        endpoints.capaianExplorer(),
      ]);
      setRegions(regionData.data);
      setCatalog(catalogData.indikator);
      const queue = await endpoints.daftarUsulan();
      setSubmissions(queue.data || []);
      if (profile.peran === "ADMIN") {
        const [accountData, logData] = await Promise.all([
          endpoints.daftarPengguna(),
          endpoints.logAudit(),
        ]);
        setUsers(accountData.data);
        setLogs(logData.data);
      }
    } catch {
      /* client.js sudah membersihkan token pada 401; halaman tinggal
         mengosongkan tampilannya. */
      notify("Sesi berakhir. Silakan login kembali.");
      clearToken();
      setMe(null);
    }
  };

  /* Keluar kini bisa dipicu dari bilah atas, jadi halaman ini harus ikut
     membersihkan dirinya saat token hilang — bukan hanya saat tombol di
     dalamnya yang ditekan. */
  useEffect(() => {
    if (token) refresh();
    else {
      reviewRequest.current += 1;
      setMe(null);
      setSubmissions([]);
      setUsers([]);
      setLogs([]);
      setEvidence(null);
      setReview(null);
    }
  }, [token]);

  useEffect(() => {
    const bagian = new URLSearchParams(location.search).get("bagian");
    if (!me || !BAGIAN_PERAN[me.peran]?.some(([id]) => id === bagian)) return;
    requestAnimationFrame(() =>
      document
        .getElementById(bagian)
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }, [location.search, me]);

  const login = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await endpoints.login(
        new URLSearchParams({
          username: form.get("username"),
          password: form.get("password"),
        }),
      );
      setToken(result.access_token);
      notifyOk("Login berhasil.");
    } catch (error) {
      /* 429 berarti pembatas laju; pesannya sudah jelas dari server. */
      notify(error.detail || error.message || "Login gagal");
    }
  };

  const loadEvidence = async (submission) => {
    try {
      const result = await endpoints.buktiUsulan(submission.id);
      setEvidence({ submission, files: result.data });
    } catch (error) {
      notify(error.message);
    }
  };

  const openEvidence = async (file) => {
    const response = await endpoints.berkasBukti(
      evidence.submission.id,
      file.id,
    );
    if (!response.ok) {
      notify("File bukti tidak dapat dibuka.");
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const openReview = async (submission, trigger) => {
    if (decisionPending.current) return;
    reviewTrigger.current = trigger;
    const requestId = ++reviewRequest.current;
    setReview({
      submission,
      loading: true,
      files: [],
      detail: null,
      metadata: null,
      loadError: "",
      decisionError: "",
      saving: false,
    });
    try {
      const [evidenceData, detail, metadata] = await Promise.all([
        endpoints.buktiUsulan(submission.id),
        endpoints.nilaiSaatIniUsulan(submission.id),
        // Indikator belum terverifikasi tetap boleh diajukan, tetapi tidak ada di API publik.
        endpoints
          .capaianExplorerDetail(submission.id_indikator, {
            tahun: submission.tahun,
            wilayah_kode: submission.wilayah_kode,
          })
          .catch(() => null),
      ]);
      if (requestId === reviewRequest.current) {
        setReview({
          submission,
          loading: false,
          files: evidenceData.data || [],
          detail,
          metadata,
          loadError: "",
          decisionError: "",
          saving: false,
        });
      }
    } catch {
      if (requestId === reviewRequest.current) {
        setReview({
          submission,
          loading: false,
          files: [],
          detail: null,
          metadata: null,
          loadError: "Nilai dan bukti belum dapat dimuat.",
          decisionError: "",
          saving: false,
        });
      }
    }
  };

  const closeReview = () => {
    if (decisionPending.current) return;
    reviewRequest.current += 1;
    setReview(null);
  };

  const decide = async (decision, reason) => {
    if (
      !review ||
      review.loading ||
      review.loadError ||
      decisionPending.current
    )
      return;
    if (decision !== "DISETUJUI" && decision !== "DITOLAK") return;
    if (decision === "DITOLAK" && !reason.trim()) return;
    decisionPending.current = true;
    const submission = review.submission;
    const body = new FormData();
    body.set("keputusan", decision);
    if (reason) body.set("alasan", reason);
    setReview(
      (current) => current && { ...current, saving: true, decisionError: "" },
    );
    try {
      const result = await endpoints.verifikasiUsulan(submission.id, body);
      notifyOk(`Usulan ${result.status.toLowerCase()}.`);
      setReview(null);
      refresh();
    } catch (error) {
      notify(error.message);
      setReview(
        (current) =>
          current && {
            ...current,
            saving: false,
            decisionError: error.message || "Keputusan belum dapat disimpan.",
          },
      );
    } finally {
      decisionPending.current = false;
    }
  };

  if (!token)
    return (
      <LoginShell>
        <form
          className="portal-surface role-login"
          data-uji="form-masuk"
          onSubmit={login}
        >
          <div className="login-head">
            <img
              className="login-logo"
              src="/logo-sebatik.svg"
              alt="Logo SEBATIK"
            />
            <h1>Masuk ke SEBATIK</h1>
            <p>Dasbor Pemantauan Ketersediaan Data ISV-IUP</p>
            <p className="login-org">BPS Provinsi Kalimantan Utara</p>
          </div>

          {message && (
            <p className="form-error" role="alert" data-uji="pesan">
              {message}
            </p>
          )}

          <label className="login-field">
            <span>Nama Pengguna</span>
            <input
              name="username"
              autoComplete="username"
              placeholder="Nama pengguna terdaftar"
              required
              autoFocus
            />
          </label>

          <label className="login-field">
            <span>Kata Sandi</span>
            {/* Tombol mata duduk di dalam bingkai isian, bukan di sebelahnya, supaya
            lebar kolomnya tetap sama dengan isian di atasnya. */}
            <span className="login-secret">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Kata sandi"
                required
              />
              <button
                type="button"
                className="login-peek"
                onClick={() => setShowPassword((v) => !v)}
                title={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                aria-label={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>

          <button className="login-submit">Masuk</button>

          <div className="login-foot">
            <p>Akses terbatas untuk admin dan walidata.</p>
            <p>Belum punya akun? Hubungi Tim Nerwilis BPS Kaltara.</p>
          </div>
        </form>
      </LoginShell>
    );

  if (!me)
    return (
      <LoginShell>
        <div className="portal-surface role-login session-loading">
          <b>Memeriksa sesi login</b>
          <span>Mohon tunggu sebentar...</span>
        </div>
      </LoginShell>
    );

  const indikatorTerpilih = catalog.find(
    (x) => x.id_indikator === draft.id_indikator,
  );
  const bagianPeran = BAGIAN_PERAN[me.peran] || [];
  const bagianQuery = new URLSearchParams(location.search).get("bagian");
  const bagianAktif = bagianPeran.some(([id]) => id === bagianQuery)
    ? bagianQuery
    : bagianPeran[0]?.[0];

  const submitValue = async (event) => {
    event.preventDefault();
    if (operatorStep !== 2 || submittingValue) return;
    /* Periode dipilih lewat Combobox yang tidak ikut validasi bawaan
       browser: tanpa penjagaan ini usulan berkala terkirim sebagai nilai
       tahunan karena periodenya kosong. */
    if (
      periodeBelumDipilih({
        jenis: draft.jenis,
        pilihanPeriode: indikatorTerpilih?.pilihan_periode,
        periode: draft.periode,
      })
    ) {
      notify("Pilih periode rilis lebih dulu untuk indikator berkala ini.");
      return;
    }
    // React 19 mengosongkan event.currentTarget setelah dispatch: elemen form
    // wajib disimpan di sini, sebelum await pertama, supaya .reset() di bawah
    // tidak melempar galat pada elemen yang sudah null.
    const form = event.currentTarget;
    setSubmittingValue(true);
    try {
      const body = new FormData(form);
      // Pilihan "Tahunan" mengirim string kosong; server membacanya sebagai tanpa periode.
      if (!body.get("periode")) body.delete("periode");
      const result = await endpoints.kirimUsulan(body);
      notifyOk(`Usulan #${result.id} dikirim untuk verifikasi.`);
      setDraft({
        id_indikator: "",
        jenis: "realisasi",
        tahun: new Date().getFullYear(),
        periode: "",
        nilai: "",
        sumber: "",
        catatan: "",
      });
      form.reset();
      setOperatorStep(1);
      setBuktiNames([]);
      refresh();
    } catch (error) {
      notify(error.message);
    } finally {
      setSubmittingValue(false);
    }
  };

  const reviewValue = (event) => {
    const form = event.currentTarget.form;
    const source = form.elements.namedItem("sumber");
    source.setCustomValidity(
      source.value.trim() ? "" : "Isi sumber/instansi pemberi data.",
    );
    if (!draft.id_indikator) {
      notify("Pilih indikator lebih dulu.");
      form.querySelector("[aria-label='Indikator yang dikirim']")?.focus();
      return;
    }
    if (
      periodeBelumDipilih({
        jenis: draft.jenis,
        pilihanPeriode: indikatorTerpilih?.pilihan_periode,
        periode: draft.periode,
      })
    ) {
      notify("Pilih periode rilis lebih dulu untuk indikator berkala ini.");
      form.querySelector("[aria-label='Periode rilis']")?.focus();
      return;
    }
    if (!form.reportValidity()) return;
    setOperatorStep(2);
  };

  const createAccount = async (event) => {
    event.preventDefault();
    // Lihat catatan di submitValue: currentTarget disimpan sebelum await.
    const form = event.currentTarget;
    try {
      const result = await endpoints.buatPengguna(new FormData(form));
      notifyOk(`Akun ${result.username} dibuat.`);
      form.reset();
      refresh();
    } catch (error) {
      notify(error.message);
    }
  };

  const toggleAccount = async (user) => {
    const body = new FormData();
    body.set("aktif", String(!user.aktif));
    try {
      await endpoints.ubahStatusPengguna(user.id, body);
      refresh();
    } catch (error) {
      notify(error.message);
    }
  };

  const resetPassword = async (value) => {
    const body = new FormData();
    body.set("password_baru", value);
    try {
      await endpoints.resetPassword(passwordUser.id, body);
      const akunSendiri = passwordUser.id === me?.id;
      setPasswordUser(null);
      notifyOk("Kata sandi direset dan wajib diganti saat login.");
      /* Reset akun sendiri menyetel bendera wajib-ganti pada sesi yang sedang
         dipakai. Tanpa memuat ulang profil, panel tetap terpasang padahal
         seluruh rute admin sudah menolak 403 — layar ganti sandi harus muncul
         lebih dulu. */
      if (akunSendiri) await refresh();
    } catch (error) {
      notify(error.detail || error.message || "Kata sandi gagal direset");
    }
  };

  const changeOwnPassword = async (event) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    if (body.get("password_baru") !== body.get("password_ulang")) {
      notify("Konfirmasi kata sandi baru belum sama.");
      return;
    }
    body.delete("password_ulang");
    try {
      await endpoints.gantiPassword(body);
      notifyOk("Kata sandi diganti. Ruang kerja terbuka.");
      refresh();
    } catch (error) {
      notify(error.detail || error.message || "Kata sandi gagal diganti");
    }
  };

  /* Sandi awal yang dibagikan admin tidak boleh jadi kredensial kerja. Layar
     ini keluar sebelum `Shell`, jadi panel yang memuat datanya sendiri
     (UnggahExcelPanel, IndikatorManager) tidak ikut terpasang dan tidak
     menembak rute yang memang menolaknya 403. */
  if (me.harus_ganti_password)
    return (
      <LoginShell>
        <form
          className="portal-surface role-login"
          data-uji="form-ganti-sandi"
          onSubmit={changeOwnPassword}
        >
          <SectionHead
            kicker="Keamanan akun"
            title="Ganti kata sandi dulu"
            desc="Akun ini masih memakai kata sandi awal. Gantilah sebelum membuka ruang kerja."
          />
          {message && (
            <PortalNotice tone={messageTone} data-uji="pesan">
              {message}
            </PortalNotice>
          )}
          <input
            name="password_lama"
            type="password"
            autoComplete="current-password"
            placeholder="Kata sandi saat ini"
            required
          />
          <input
            name="password_baru"
            type="password"
            autoComplete="new-password"
            placeholder="Kata sandi baru (12-128 karakter)"
            required
          />
          <input
            name="password_ulang"
            type="password"
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            required
          />
          <button className="login-submit">Simpan kata sandi</button>
        </form>
      </LoginShell>
    );

  /* Ruang kerja tidak memakai pita kepala halaman. Identitas dan peran sudah
     terbaca di bilah atas, dan pita biru setinggi 300px hanya mendorong isian
     yang justru jadi alasan orang membuka halaman ini. `bare` melewatinya. */
  return (
    <Shell active={RUTE.masuk} title="Ruang Kerja" bare>
      {message && (
        <PortalNotice tone={messageTone} data-uji="pesan">
          {message}
        </PortalNotice>
      )}

      <nav
        className="operator-menu portal-surface portal-workspace-nav"
        aria-label="Bagian ruang kerja"
      >
        {bagianPeran.map(([id, label]) => (
          <a
            key={id}
            href={`${ke(RUTE.masuk)}?bagian=${id}`}
            aria-current={bagianAktif === id ? "page" : undefined}
          >
            <span>
              <b>{label}</b>
              {id === "verifikasi-satuan" && (
                <small>
                  {
                    submissions.filter(
                      (item) => item.status === "MENUNGGU_VERIFIKASI",
                    ).length
                  }{" "}
                  menunggu
                </small>
              )}
            </span>
          </a>
        ))}
      </nav>

      {me?.peran === "ADMIN" && (
        <>
          <section className="workspace-grid">
            <Reveal
              as="form"
              className="portal-surface role-form"
              data-uji="form-akun"
              onSubmit={createAccount}
            >
              <SectionHead
                kicker="Manajemen akses"
                title="Tambahkan pengguna"
                desc="Operator dapat ditempatkan di provinsi atau kabupaten/kota. Verifikator hanya di provinsi."
              />
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="akun-username">Nama pengguna</FieldLabel>
                  <Input
                    id="akun-username"
                    name="username"
                    autoComplete="username"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="akun-nama">Nama lengkap</FieldLabel>
                  <Input id="akun-nama" name="nama" required />
                </Field>
                <Field>
                  <FieldLabel htmlFor="akun-password">
                    Kata sandi awal
                  </FieldLabel>
                  <Input
                    id="akun-password"
                    name="password"
                    type="password"
                    minLength={12}
                    autoComplete="new-password"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="akun-peran">Peran akun</FieldLabel>
                  <Combobox
                    id="akun-peran"
                    name="peran"
                    value={accountRole}
                    onChange={setAccountRole}
                    options={[
                      { value: "OPERATOR", label: "Operator" },
                      { value: "VERIFIKATOR", label: "Verifikator" },
                      { value: "ADMIN", label: "Admin" },
                    ]}
                    ariaLabel="Peran akun"
                  />
                </Field>
                {accountRole !== "ADMIN" &&
                  (accountRole === "VERIFIKATOR" ? (
                    <>
                      <input type="hidden" name="wilayah_kode" value="65" />
                      <Field>
                        <FieldTitle>Wilayah verifikator</FieldTitle>
                        <div className="locked-field">
                          Provinsi Kalimantan Utara
                        </div>
                      </Field>
                    </>
                  ) : (
                    <Field>
                      <FieldLabel htmlFor="akun-wilayah">
                        Wilayah operator
                      </FieldLabel>
                      <Combobox
                        id="akun-wilayah"
                        name="wilayah_kode"
                        options={regions.map((x) => ({
                          value: x.kode,
                          label: x.nama,
                        }))}
                        ariaLabel="Wilayah operator"
                        placeholder="Pilih wilayah operator"
                      />
                    </Field>
                  ))}
              </FieldGroup>
              <button>Buat akun</button>
            </Reveal>

            <Reveal
              as="section"
              id="ringkasan"
              delay={60}
              className="portal-surface role-summary"
            >
              <span className="kicker">Ringkasan akses</span>
              <h2>{users.length} akun terdaftar</h2>
              <div className="role-counts">
                {["ADMIN", "OPERATOR", "VERIFIKATOR"].map((role) => (
                  <div key={role}>
                    <b>{users.filter((u) => u.peran === role).length}</b>
                    <span>{role}</span>
                  </div>
                ))}
              </div>
              <p>
                Admin dapat membuat akun, mengubah status aktif, mereset kata
                sandi, melihat bukti, dan memantau antrean.
              </p>
            </Reveal>
          </section>

          <WorkspacePanel
            id="pengguna"
            delay={40}
            kicker="Pengguna"
            title="Daftar akun dan akses"
          >
            <div className="overflow-auto overscroll-x-contain">
              <Table className="workspace-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Pengguna</TableHead>
                    <TableHead>Peran</TableHead>
                    <TableHead>Wilayah</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id} data-uji={`akun-${user.username}`}>
                      <TableCell>
                        <b>{user.nama}</b>
                        <small>{user.username}</small>
                      </TableCell>
                      <TableCell>{user.peran}</TableCell>
                      <TableCell>{user.wilayah || "Seluruh wilayah"}</TableCell>
                      <TableCell>
                        <span
                          className={`indicator-state ${user.aktif ? "tersedia" : "belum-tersedia"}`}
                        >
                          {user.aktif ? "Aktif" : "Nonaktif"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="row-actions">
                          <button onClick={() => toggleAccount(user)}>
                            {user.aktif ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button onClick={() => setPasswordUser(user)}>
                            Reset password
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </WorkspacePanel>

          <div id="unggah-master">
            <UnggahExcelPanel onNotify={notify} onSelesai={refresh} />
          </div>
        </>
      )}

      {me?.peran === "OPERATOR" && (
        <section id="input-satuan" className="workspace-grid operator-grid">
          <Reveal
            as="form"
            className="portal-surface role-form"
            data-uji="form-usulan"
            onSubmit={submitValue}
          >
            <SectionHead
              kicker="Input realisasi / target"
              title="Kirim data indikator"
              desc="Koreksi angka dibuat sebagai usulan baru agar riwayat lama tidak hilang."
            />
            <p className="form-hint">
              Langkah {operatorStep} dari 2 ·{" "}
              {operatorStep === 1 ? "Isi data" : "Tinjau usulan"}
            </p>
            <FieldGroup
              className="operator-form-step"
              hidden={operatorStep !== 1}
            >
              <Field data-invalid={!draft.id_indikator}>
                <FieldLabel htmlFor="usulan-indikator">Indikator</FieldLabel>
                <Combobox
                  id="usulan-indikator"
                  name="id_indikator"
                  value={draft.id_indikator}
                  onChange={(value) =>
                    setDraft({ ...draft, id_indikator: value, periode: "" })
                  }
                  options={catalog.map((x) => ({
                    value: x.id_indikator,
                    label: x.nama_indikator,
                    code: x.kode_indikator,
                  }))}
                  ariaLabel="Indikator yang dikirim"
                  placeholder="Pilih indikator"
                  emptyText="Tidak ada indikator yang cocok"
                />
              </Field>
              {/* Wilayah operator tetap dikunci server saat usulan dibuat. */}
              <Field>
                <FieldLabel htmlFor="usulan-jenis">Jenis nilai</FieldLabel>
                <Combobox
                  id="usulan-jenis"
                  name="jenis"
                  value={draft.jenis}
                  onChange={(value) =>
                    setDraft({ ...draft, jenis: value, periode: "" })
                  }
                  options={[
                    { value: "realisasi", label: "Realisasi" },
                    { value: "target", label: "Target" },
                  ]}
                  ariaLabel="Jenis nilai"
                />
              </Field>
              <div className="form-pair">
                <Field>
                  <FieldLabel htmlFor="usulan-tahun">Tahun</FieldLabel>
                  <input
                    id="usulan-tahun"
                    name="tahun"
                    type="number"
                    min="2000"
                    max="2045"
                    value={draft.tahun}
                    onChange={(e) =>
                      setDraft({ ...draft, tahun: e.target.value })
                    }
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="usulan-periode">
                    Periode rilis
                  </FieldLabel>
                  <PilihanPeriode
                    id="usulan-periode"
                    pilihan={
                      draft.jenis === "target"
                        ? []
                        : indikatorTerpilih?.pilihan_periode || []
                    }
                    value={draft.periode}
                    onChange={(periode) => setDraft({ ...draft, periode })}
                  />
                </Field>
              </div>
              <div className="form-pair">
                <Field>
                  <FieldLabel htmlFor="usulan-nilai">Nilai</FieldLabel>
                  <input
                    id="usulan-nilai"
                    name="nilai"
                    type="number"
                    step="any"
                    value={draft.nilai}
                    onChange={(e) =>
                      setDraft({ ...draft, nilai: e.target.value })
                    }
                    placeholder={
                      draft.jenis === "target"
                        ? "Nilai target"
                        : "Nilai realisasi"
                    }
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="usulan-sumber">
                    Sumber/instansi pemberi data
                  </FieldLabel>
                  <input
                    id="usulan-sumber"
                    name="sumber"
                    value={draft.sumber}
                    onChange={(e) => {
                      e.target.setCustomValidity("");
                      setDraft({ ...draft, sumber: e.target.value });
                    }}
                    placeholder="Sumber/instansi pemberi data"
                    required
                  />
                </Field>
              </div>
              {indikatorTerpilih && (
                <small className="form-hint">
                  {keteranganSatuan(indikatorTerpilih.satuan)}
                </small>
              )}
              <small className="form-hint">
                Untuk indikator berkala, kirim tiap rilis sebagai satu usulan.
                Dasbor otomatis memakai rilis terakhir yang telah disetujui.
              </small>
              <Field>
                <FieldLabel htmlFor="usulan-catatan">
                  Catatan atau alasan koreksi
                </FieldLabel>
                <textarea
                  id="usulan-catatan"
                  name="catatan"
                  value={draft.catatan}
                  onChange={(e) =>
                    setDraft({ ...draft, catatan: e.target.value })
                  }
                  placeholder="Catatan atau alasan koreksi"
                />
              </Field>
              <Field className="file-field">
                <FieldLabel htmlFor="usulan-bukti">
                  Bukti dukung wajib
                </FieldLabel>
                <input
                  id="usulan-bukti"
                  name="bukti"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.xlsx"
                  multiple
                  required
                  onChange={(event) =>
                    setBuktiNames(
                      Array.from(event.target.files || [], (file) => file.name),
                    )
                  }
                />
                <small>
                  Surat permintaan, balasan OPD, publikasi, atau dokumen
                  pendukung. Maksimal 10 MB/file.
                </small>
              </Field>
            </FieldGroup>
            {operatorStep === 1 ? (
              <button type="button" onClick={reviewValue}>
                Tinjau usulan
              </button>
            ) : (
              <Card className="portal-operator-review">
                <CardHeader>
                  <CardTitle>Periksa sebelum dikirim</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl>
                    <div>
                      <dt>Indikator</dt>
                      <dd>{indikatorTerpilih?.nama_indikator}</dd>
                    </div>
                    <div>
                      <dt>Jenis dan waktu</dt>
                      <dd>
                        {draft.jenis} · {draft.tahun}
                        {draft.periode ? ` · periode ${draft.periode}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt>Nilai</dt>
                      <dd>{draft.nilai}</dd>
                    </div>
                    <div>
                      <dt>Sumber</dt>
                      <dd>{draft.sumber}</dd>
                    </div>
                    <div>
                      <dt>Bukti</dt>
                      <dd>{buktiNames.join(", ")}</dd>
                    </div>
                  </dl>
                  <div className="row-actions">
                    <button
                      type="button"
                      onClick={() => setOperatorStep(1)}
                      disabled={submittingValue}
                    >
                      Kembali mengedit
                    </button>
                    <button type="submit" disabled={submittingValue}>
                      {submittingValue ? "Mengirim…" : "Kirim untuk disetujui"}
                    </button>
                  </div>
                </CardContent>
              </Card>
            )}
          </Reveal>

          <Reveal
            as="section"
            id="ringkasan"
            delay={60}
            className="portal-surface role-summary"
          >
            <span className="kicker">Alur operator</span>
            <h2>Input → bukti → verifikasi</h2>
            <OperatorFlow />
          </Reveal>
        </section>
      )}

      {(me?.peran === "VERIFIKATOR" || me?.peran === "ADMIN") && (
        <WorkspacePanel
          id={me?.peran === "VERIFIKATOR" ? "verifikasi-satuan" : "antrean"}
          delay={40}
          className="verification-queue"
          kicker="Antrean verifikasi"
          title="Data masuk dari seluruh wilayah"
          desc="Periksa angka, sumber, dan bukti sebelum mengambil keputusan."
          actions={
            <span className="count-pill">
              {
                submissions.filter((x) => x.status === "MENUNGGU_VERIFIKASI")
                  .length
              }{" "}
              menunggu
            </span>
          }
        >
          <SubmissionTable
            rows={submissions}
            canDecide={me?.peran === "VERIFIKATOR"}
            onReview={me?.peran === "VERIFIKATOR" ? openReview : loadEvidence}
          />
        </WorkspacePanel>
      )}

      {me?.peran === "OPERATOR" && (
        <div id="riwayat">
          <WorkspacePanel
            delay={40}
            kicker="Riwayat usulan"
            title="Status data yang pernah dikirim"
          >
            <SubmissionTable
              rows={submissions}
              onReview={loadEvidence}
              onCorrect={(row) => {
                setDraft({
                  id_indikator: row.id_indikator,
                  jenis: row.jenis || "realisasi",
                  tahun: row.tahun,
                  periode: row.periode ? String(row.periode) : "",
                  nilai: row.nilai,
                  sumber: row.sumber,
                  catatan: `Koreksi usulan #${row.id}: ${row.alasan_verifikasi || ""}`,
                });
                scrollTo({ top: 300, behavior: "smooth" });
              }}
            />
          </WorkspacePanel>
        </div>
      )}

      {(me?.peran === "OPERATOR" || me?.peran === "VERIFIKATOR") && (
        <div
          id={
            me?.peran === "VERIFIKATOR" ? "verifikasi-massal" : "import-massal"
          }
        >
          <ImportMassal me={me} onNotify={notify} onSelesai={refresh} />
        </div>
      )}

      {me?.peran === "ADMIN" && (
        <WorkspacePanel
          id="audit"
          delay={40}
          kicker="Audit nilai"
          title="Jejak perubahan terverifikasi"
        >
          <div className="overflow-auto overscroll-x-contain">
            <Table className="workspace-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Pengguna</TableHead>
                  <TableHead>Indikator</TableHead>
                  <TableHead>Nilai lama</TableHead>
                  <TableHead>Nilai baru</TableHead>
                  <TableHead>Sumber</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{dateText(row.waktu)}</TableCell>
                    <TableCell>{row.username || "sistem"}</TableCell>
                    <TableCell>{row.id_indikator}</TableCell>
                    <TableCell>{row.nilai_lama ?? "—"}</TableCell>
                    <TableCell>{row.nilai_baru ?? "—"}</TableCell>
                    <TableCell>{row.sumber_perubahan}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </WorkspacePanel>
      )}

      {me?.peran === "ADMIN" && (
        <div id="indikator">
          <IndikatorManager />
        </div>
      )}

      <Dialog
        open={Boolean(evidence)}
        onOpenChange={(open) => {
          if (!open) setEvidence(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Bukti dukung usulan #{evidence?.submission.id}
            </DialogTitle>
            <DialogDescription>
              {evidence?.submission.id_indikator} ·{" "}
              {evidence?.submission.wilayah}
            </DialogDescription>
          </DialogHeader>
          {evidence?.files.length ? (
            evidence.files.map((file) => (
              <button
                className="evidence-file"
                type="button"
                key={file.id}
                onClick={() => openEvidence(file)}
              >
                <Eye size={18} />
                <span>
                  <b>{file.nama_file}</b>
                  <small>
                    {Math.ceil(file.ukuran / 1024)} KB · {file.mime_type}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <Empty className="min-h-40 gap-3 p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileWarning size={20} />
                </EmptyMedia>
                <EmptyTitle>Belum ada bukti dukung</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </DialogContent>
      </Dialog>
      {passwordUser && (
        <PasswordResetModal
          user={passwordUser}
          onClose={() => setPasswordUser(null)}
          onSubmit={resetPassword}
        />
      )}
      <SubmissionReviewDialog
        review={review}
        loading={review?.loading}
        loadError={review?.loadError}
        decisionError={review?.decisionError}
        canDecide={me?.peran === "VERIFIKATOR"}
        saving={review?.saving}
        onRetryLoad={() =>
          review && openReview(review.submission, reviewTrigger.current)
        }
        onClose={closeReview}
        onRestoreFocus={() => {
          const target = reviewTrigger.current?.isConnected
            ? reviewTrigger.current
            : document.querySelector('.operator-menu [aria-current="page"]');
          target?.focus();
        }}
        onApprove={() => decide("DISETUJUI", "")}
        onReject={(reason) => decide("DITOLAK", reason)}
        onOpenEvidence={async (file) => {
          if (!review) return;
          try {
            const response = await endpoints.berkasBukti(
              review.submission.id,
              file.id,
            );
            if (!response.ok) {
              notify("File bukti tidak dapat dibuka.");
              return;
            }
            const url = URL.createObjectURL(await response.blob());
            window.open(url, "_blank", "noopener,noreferrer");
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          } catch {
            notify("File bukti tidak dapat dibuka.");
          }
        }}
      />
    </Shell>
  );
}

/* ==========================================================================
   Router
   ========================================================================== */
