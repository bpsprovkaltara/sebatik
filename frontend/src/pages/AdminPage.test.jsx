/* @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MemoryRouter } from "react-router-dom";

import AdminPage from "./AdminPage";
import * as endpoints from "../api/endpoints";
import { ApiError } from "../api/client";
import { clearToken, setToken } from "../auth";
import { AuthProvider } from "../context/AuthContext";
vi.mock("../components/ui/combobox", () => ({
  Combobox: ({
    name,
    value,
    defaultValue,
    onChange,
    options,
    ariaLabel,
    id,
  }) => (
    <select
      id={id}
      name={name}
      value={value ?? defaultValue ?? ""}
      aria-label={ariaLabel}
      onChange={(event) => onChange?.(event.target.value)}
    >
      <option value="">Pilih</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let wadah;

async function render(element, initialEntries = ["/"]) {
  wadah = document.createElement("div");
  document.body.appendChild(wadah);
  root = createRoot(wadah);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={initialEntries}>
        <AuthProvider>{element}</AuthProvider>
      </MemoryRouter>,
    ),
  );
  return wadah;
}

beforeEach(() => {
  setToken("token-uji");
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  if (root) act(() => root.unmount());
  wadah?.remove();
  root = undefined;
  clearToken();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const usulanTinjauan = (id) => ({
  id,
  id_indikator: "ISV-001",
  wilayah_kode: "65",
  wilayah: "Kalimantan Utara",
  pengusul: "Operator",
  tahun: 2025,
  jenis: "realisasi",
  periode: null,
  nilai: 8,
  sumber: "BPS",
  jumlah_bukti: 1,
  status: "MENUNGGU_VERIFIKASI",
});

function siapkanVerifikator(rows) {
  vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
    peran: "VERIFIKATOR",
    nama: "Verifikator",
    wilayah_kode: "65",
    harus_ganti_password: false,
  });
  vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
  vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({ indikator: [] });
  vi.spyOn(endpoints, "daftarUsulan").mockResolvedValue({ data: rows });
}

describe("navigasi ruang kerja", () => {
  const tujuan = (el) =>
    [...el.querySelectorAll('nav[aria-label="Bagian ruang kerja"] a')].map(
      (link) => new URLSearchParams(link.hash.split("?")[1]).get("bagian"),
    );

  it("membatasi bagian operator dan verifikator sesuai peran", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      peran: "OPERATOR",
      nama: "Operator",
      harus_ganti_password: false,
    });
    vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({ indikator: [] });
    vi.spyOn(endpoints, "daftarUsulan").mockResolvedValue({ data: [] });
    const el = await render(<AdminPage />);
    expect(tujuan(el)).toEqual([
      "ringkasan",
      "input-satuan",
      "riwayat",
      "import-massal",
    ]);
    expect(el.querySelector("#pengguna")).toBeNull();
  });

  it("hanya memberi verifikator navigasi dan tindakan verifikasi", async () => {
    siapkanVerifikator([usulanTinjauan(11)]);
    const el = await render(<AdminPage />);
    expect(tujuan(el)).toEqual(["verifikasi-satuan", "verifikasi-massal"]);
    expect(el.querySelector('[data-uji="tinjau-usulan"]')).toBeTruthy();
    expect(el.querySelector("#pengguna")).toBeNull();
  });

  it("mengabaikan bagian admin yang diminta lewat URL oleh operator", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      peran: "OPERATOR",
      nama: "Operator",
      harus_ganti_password: false,
    });
    vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({ indikator: [] });
    vi.spyOn(endpoints, "daftarUsulan").mockResolvedValue({ data: [] });
    const el = await render(<AdminPage />, ["/masuk?bagian=indikator"]);
    expect(
      el.querySelector(
        'nav[aria-label="Bagian ruang kerja"] [aria-current="page"]',
      )?.textContent,
    ).toContain("Ringkasan");
    expect(el.querySelector("#indikator")).toBeNull();
  });

  it("menampilkan antrean admin tanpa tindakan keputusan", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      id: 1,
      peran: "ADMIN",
      nama: "Administrator",
      harus_ganti_password: false,
    });
    vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({ indikator: [] });
    vi.spyOn(endpoints, "daftarUsulan").mockResolvedValue({
      data: [usulanTinjauan(12)],
    });
    vi.spyOn(endpoints, "daftarPengguna").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "logAudit").mockResolvedValue({ data: [] });
    const keputusan = vi.spyOn(endpoints, "verifikasiUsulan");
    const el = await render(<AdminPage />);
    expect(tujuan(el)).toEqual([
      "ringkasan",
      "pengguna",
      "unggah-master",
      "antrean",
      "audit",
      "indikator",
    ]);
    expect(el.querySelector('[data-uji="usulan-12"]')).toBeTruthy();
    expect(el.querySelector('[data-uji="tinjau-usulan"]')).toBeNull();
    expect(keputusan).not.toHaveBeenCalled();
    expect(el.querySelector('label[for="akun-username"]')).toBeTruthy();
    expect(el.querySelector('label[for="akun-peran"]')).toBeTruthy();
  });
});

/* Akun yang masih menyandang bendera ditolak 403 di seluruh rute istimewa.
   Ruang kerja tidak boleh dirender — bukan hanya karena tampilannya kosong,
   tetapi karena panel di dalamnya memuat datanya sendiri saat dipasang. */
describe("gerbang wajib ganti sandi", () => {
  it("menampilkan layar ganti sandi dan tidak memuat antrean usulan", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      peran: "OPERATOR",
      nama: "Operator Baru",
      harus_ganti_password: true,
    });
    const antrean = vi
      .spyOn(endpoints, "daftarUsulan")
      .mockResolvedValue({ data: [] });
    const wilayah = vi
      .spyOn(endpoints, "wilayah")
      .mockResolvedValue({ data: [] });

    const el = await render(<AdminPage />);

    expect(el.textContent).toContain("Ganti kata sandi dulu");
    expect(el.querySelector('[name="password_lama"]')).toBeTruthy();
    expect(el.querySelector('[name="password_baru"]')).toBeTruthy();
    expect(antrean).not.toHaveBeenCalled();
    expect(wilayah).not.toHaveBeenCalled();
  });

  it("mengirim konfirmasi sandi ke server dan menolak yang tidak sama", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      peran: "OPERATOR",
      nama: "Operator Baru",
      harus_ganti_password: true,
    });
    const ganti = vi
      .spyOn(endpoints, "gantiPassword")
      .mockResolvedValue({ status: "PASSWORD_DIGANTI" });

    const el = await render(<AdminPage />);
    const form = el.querySelector('[data-uji="form-ganti-sandi"]');
    isiInput(form, "password_lama", "Sandi-Awal-2026!");
    isiInput(form, "password_baru", "Sandi-Baru-Sekali-2026!");
    isiInput(form, "password_ulang", "Sandi-Beda-Sekali-2026!");
    await kirimFormulir(form);

    expect(ganti).not.toHaveBeenCalled();
    expect(el.textContent).toContain("Konfirmasi kata sandi baru belum sama.");

    isiInput(form, "password_ulang", "Sandi-Baru-Sekali-2026!");
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

    expect(ganti).toHaveBeenCalledTimes(1);
    const body = ganti.mock.calls[0][0];
    expect(body.get("password_lama")).toBe("Sandi-Awal-2026!");
    expect(body.get("password_baru")).toBe("Sandi-Baru-Sekali-2026!");
    expect(body.get("password_ulang")).toBe("Sandi-Baru-Sekali-2026!");
  });

  it("membuka ruang kerja setelah bendera padam", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      peran: "OPERATOR",
      nama: "Operator Lama",
      harus_ganti_password: false,
    });
    const antrean = vi
      .spyOn(endpoints, "daftarUsulan")
      .mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({ indikator: [] });

    const el = await render(<AdminPage />);

    expect(el.textContent).not.toContain("Ganti kata sandi dulu");
    expect(antrean).toHaveBeenCalled();
    expect(
      el.querySelector('nav[aria-label="Bagian ruang kerja"]'),
    ).toBeTruthy();
    expect(
      el.querySelector('a[href="#/masuk?bagian=import-massal"]'),
    ).toBeTruthy();
    expect(el.querySelector("#import-massal")).toBeTruthy();
  });
});

describe("keputusan verifikator", () => {
  it("tetap dapat meninjau indikator yang belum tersedia pada API publik", async () => {
    siapkanVerifikator([usulanTinjauan(1)]);
    vi.spyOn(endpoints, "buktiUsulan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "nilaiSaatIniUsulan").mockResolvedValue({
      nilai: null,
      nilai_teks: null,
    });
    vi.spyOn(endpoints, "capaianExplorerDetail").mockRejectedValue(
      new Error("Tidak ditemukan"),
    );

    const el = await render(<AdminPage />);
    await act(async () =>
      el.querySelector('[data-uji="tinjau-usulan"]').click(),
    );
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog.textContent).toContain("Belum ada nilai");
    expect(dialog.textContent).toContain("Belum tercatat");
    expect(
      [...dialog.querySelectorAll("button")].find(
        (node) => node.textContent === "Setujui usulan",
      ),
    ).toBeTruthy();
  });

  it("mengabaikan muatan tinjauan yang datang setelah usulan lain dibuka", async () => {
    siapkanVerifikator([usulanTinjauan(1), usulanTinjauan(2)]);
    let selesaikanPertama;
    vi.spyOn(endpoints, "buktiUsulan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "nilaiSaatIniUsulan").mockImplementation((id) =>
      id === 1
        ? new Promise((resolve) => {
            selesaikanPertama = resolve;
          })
        : Promise.resolve({ nilai: 2, nilai_teks: null }),
    );
    vi.spyOn(endpoints, "capaianExplorerDetail").mockResolvedValue({
      satuan: "Persen",
      periodisitas: "TAHUNAN",
    });

    const el = await render(<AdminPage />);
    expect(
      el.querySelector('[data-uji="usulan-1"] .evidence-button'),
    ).toBeNull();
    expect(
      el.querySelectorAll('[data-uji="usulan-1"] [data-uji="tinjau-usulan"]'),
    ).toHaveLength(1);
    act(() =>
      el
        .querySelector('[data-uji="usulan-1"] [data-uji="tinjau-usulan"]')
        .click(),
    );
    await act(async () =>
      el
        .querySelector('[data-uji="usulan-2"] [data-uji="tinjau-usulan"]')
        .click(),
    );
    expect(document.querySelector('[role="dialog"]').textContent).toContain(
      "Tinjau usulan #2",
    );
    expect(document.querySelector('[role="dialog"]').textContent).toContain(
      "Nilai saat ini2",
    );

    await act(async () => selesaikanPertama({ nilai: 1, nilai_teks: null }));
    expect(document.querySelector('[role="dialog"]').textContent).toContain(
      "Tinjau usulan #2",
    );
    expect(document.querySelector('[role="dialog"]').textContent).not.toContain(
      "Nilai saat ini1",
    );
  });

  it("mengirim satu keputusan meskipun tombol ditekan dua kali", async () => {
    siapkanVerifikator([usulanTinjauan(1)]);
    vi.spyOn(endpoints, "buktiUsulan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "nilaiSaatIniUsulan").mockResolvedValue({
      nilai: 0,
      nilai_teks: null,
    });
    vi.spyOn(endpoints, "capaianExplorerDetail").mockResolvedValue({
      satuan: "Persen",
    });
    let selesaikanKeputusan;
    const putuskan = vi.spyOn(endpoints, "verifikasiUsulan").mockImplementation(
      () =>
        new Promise((resolve) => {
          selesaikanKeputusan = resolve;
        }),
    );

    const el = await render(<AdminPage />);
    await act(async () =>
      el.querySelector('[data-uji="tinjau-usulan"]').click(),
    );
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog.textContent).toContain("Nilai saat ini0");
    act(() => dialog.querySelector('[role="checkbox"]').click());
    const tombol = [...dialog.querySelectorAll("button")].find(
      (node) => node.textContent === "Setujui usulan",
    );
    act(() => {
      tombol.click();
      tombol.click();
    });
    expect(putuskan).toHaveBeenCalledTimes(1);
    expect(dialog.textContent).toContain("Menyimpan…");
    await act(async () => selesaikanKeputusan({ status: "DISETUJUI" }));
  });
});

/* Periode kini dipilih lewat Combobox, yang tidak ikut validasi bawaan
   browser: formulir harus menahannya sendiri supaya usulan berkala tidak
   terkirim sebagai nilai tahunan. */
/* Isian usulan dikendalikan React (`value` dari state), jadi menulis `.value`
   langsung akan tertimpa render berikutnya. Penulis nilai harus lewat setter
   bawaan + event `input` supaya state ikut berubah. */
function isiInput(form, name, value) {
  const node = form.querySelector(`[name="${name}"]`);
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set;
  act(() => {
    setter.call(node, value);
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/* Submit dikirim sebagai event, bukan lewat requestSubmit(): validasi berkas
   bawaan jsdom menolak `accept=".pdf,..."` sehingga handler-nya tak pernah
   dipanggil. Yang diuji di sini penjagaan periode milik halaman, bukan validasi
   peramban. */
const kirimFormulir = (form) =>
  act(() =>
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    ),
  );

describe("validasi periode usulan", () => {
  async function siapkanForm() {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      peran: "OPERATOR",
      nama: "Operator Bulungan",
      wilayah_kode: "6501",
      harus_ganti_password: false,
    });
    vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "daftarUsulan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({
      indikator: [
        {
          id_indikator: "IUP-028",
          kode_indikator: "28",
          nama_indikator: "Inflasi Bulanan",
          pilihan_periode: [{ periode: 1, label: "Maret" }],
        },
      ],
    });
    vi.spyOn(endpoints, "kirimUsulan").mockResolvedValue({ id: 1 });

    const el = await render(<AdminPage />);
    const form = el.querySelector('[data-uji="form-usulan"]');
    act(() => {
      const select = form.querySelector('[name="id_indikator"]');
      select.value = "IUP-028";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    isiInput(form, "tahun", "2026");
    isiInput(form, "nilai", "3.9");
    isiInput(form, "sumber", "BPS");
    return { el, form };
  }

  it("menolak kiriman berkala tanpa periode terpilih", async () => {
    const kirim = vi.spyOn(endpoints, "kirimUsulan");
    const { el, form } = await siapkanForm();

    await act(async () => form.querySelector('button[type="button"]').click());

    expect(kirim).not.toHaveBeenCalled();
    expect(el.textContent).toContain("Pilih periode rilis lebih dulu");
  });

  it("mengirim usulan setelah periode dipilih", async () => {
    const kirim = vi.spyOn(endpoints, "kirimUsulan");
    const { form } = await siapkanForm();
    act(() => {
      const select = form.querySelector('[name="periode"]');
      select.value = "1";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    form.reportValidity = () => true;
    await act(async () => form.querySelector('button[type="button"]').click());
    expect(kirim).not.toHaveBeenCalled();
    await kirimFormulir(form);

    expect(kirim).toHaveBeenCalledTimes(1);
    expect(kirim.mock.calls[0][0].get("periode")).toBe("1");
  });
});

/* Tombol "Reset password" pada baris akun sendiri menyetel bendera wajib ganti
   pada akun yang sedang dipakai. Tanpa memuat ulang profil, panel tetap
   terpasang padahal seluruh rute admin sudah menolak 403 — persis keluhan
   "tombol reset tidak berfungsi". */
function setNilai(node, value) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set;
  act(() => {
    setter.call(node, value);
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function siapkanPanelAdmin() {
  vi.spyOn(endpoints, "wilayah").mockResolvedValue({ data: [] });
  vi.spyOn(endpoints, "capaianExplorer").mockResolvedValue({ indikator: [] });
  vi.spyOn(endpoints, "daftarUsulan").mockResolvedValue({ data: [] });
  vi.spyOn(endpoints, "daftarPengguna").mockResolvedValue({
    data: [
      {
        id: 1,
        username: "admin",
        nama: "Administrator",
        peran: "ADMIN",
        aktif: true,
        harus_ganti_password: false,
      },
    ],
  });
  vi.spyOn(endpoints, "logAudit").mockResolvedValue({ data: [] });
  return render(<AdminPage />);
}

async function resetAkunSendiri(el) {
  const baris = el.querySelector('[data-uji="akun-admin"]');
  const tombol = [...baris.querySelectorAll("button")].find(
    (b) => b.textContent === "Reset password",
  );
  await act(async () =>
    tombol.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  setNilai(
    document.querySelector("#password-reset-value"),
    "Sandi-Baru-Sekali-2026!",
  );
  await kirimFormulir(document.querySelector(".password-modal form"));
}

describe("reset kata sandi dari panel admin", () => {
  it("mengembalikan admin ke layar wajib ganti sandi saat mereset akun sendiri", async () => {
    const profil = vi.spyOn(endpoints, "profilSaya");
    profil.mockResolvedValueOnce({
      id: 1,
      peran: "ADMIN",
      nama: "Administrator",
      harus_ganti_password: false,
    });
    profil.mockResolvedValue({
      id: 1,
      peran: "ADMIN",
      nama: "Administrator",
      harus_ganti_password: true,
    });
    const reset = vi
      .spyOn(endpoints, "resetPassword")
      .mockResolvedValue({ status: "PASSWORD_DIRESET" });

    const el = await siapkanPanelAdmin();
    await resetAkunSendiri(el);

    expect(reset).toHaveBeenCalledTimes(1);
    expect(profil).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain("Ganti kata sandi dulu");
  });

  it("menampilkan alasan dari server saat reset ditolak", async () => {
    vi.spyOn(endpoints, "profilSaya").mockResolvedValue({
      id: 1,
      peran: "ADMIN",
      nama: "Administrator",
      harus_ganti_password: false,
    });
    vi.spyOn(endpoints, "resetPassword").mockRejectedValue(
      new ApiError(
        403,
        "API gagal (403)",
        "Wajib mengganti kata sandi sebelum melanjutkan",
      ),
    );

    const el = await siapkanPanelAdmin();
    await resetAkunSendiri(el);

    expect(el.textContent).toContain(
      "Wajib mengganti kata sandi sebelum melanjutkan",
    );
  });
});
