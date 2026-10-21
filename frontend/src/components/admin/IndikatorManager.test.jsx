/* @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";

import { IndikatorManager, pesanGalat } from "./IndikatorManager";
import * as endpoints from "../../api/endpoints";
vi.mock("../ui/combobox", () => ({
  Combobox: ({ name, value, defaultValue, onChange, options, ariaLabel }) => (
    <select
      name={name}
      {...(value === undefined
        ? { defaultValue: defaultValue ?? "" }
        : { value })}
      aria-label={ariaLabel}
      onChange={(event) => onChange?.(event.target.value)}
    >
      <option value="">Pilih</option>
      {options
        .filter((option) => option.value !== "")
        .map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
    </select>
  ),
}));

function pilihOpsi(wadah, name, value) {
  act(() => {
    const select = wadah.querySelector(`select[name="${name}"]`);
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let wadah;

const opsi = {
  kelompok: ["Transformasi Sosial"],
  kelompok_makro: ["Non-Makro"],
};

beforeEach(() => {
  vi.spyOn(endpoints, "opsiFormIndikatorAdmin").mockResolvedValue(opsi);
});

function render(element) {
  wadah = document.createElement("div");
  document.body.appendChild(wadah);
  root = createRoot(wadah);
  act(() => root.render(element));
  return wadah;
}

afterEach(() => {
  if (root) act(() => root.unmount());
  wadah?.remove();
  root = undefined;
  vi.restoreAllMocks();
});

const baris = {
  id_indikator: "ISV-999",
  kategori: "ISV",
  nomor: 999,
  nama_indikator: "Indikator Uji",
  kelompok: "Kelompok Uji",
  status_ketersediaan: "Tersedia",
  punya_nilai: false,
};

describe("IndikatorManager", () => {
  it("menampilkan baris dari daftarIndikatorAdmin", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [baris],
      total: 1,
      page: 1,
      page_size: 25,
    });
    render(<IndikatorManager />);
    await act(async () => {});
    expect(wadah.textContent).toContain("Indikator Uji");
  });

  it("tetap mengaktifkan tombol hapus saat indikator punya nilai", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [{ ...baris, punya_nilai: true }],
      total: 1,
      page: 1,
      page_size: 25,
    });
    render(<IndikatorManager />);
    await act(async () => {});
    const tombolHapus = wadah.querySelector('[data-uji="hapus-ISV-999"]');
    expect(tombolHapus.disabled).toBe(false);
  });

  it("memanggil buatIndikatorAdmin saat form tambah disubmit", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      page_size: 25,
    });
    const buat = vi
      .spyOn(endpoints, "buatIndikatorAdmin")
      .mockResolvedValue({ status: "DIBUAT", id_indikator: "ISV-999" });
    render(<IndikatorManager />);
    await act(async () => {});

    await act(async () =>
      wadah.querySelector('[data-uji="tombol-tambah"]').click(),
    );

    const form = wadah.querySelector('[data-uji="form-indikator"]');
    form.querySelector('[name="id_indikator"]').value = "ISV-999";
    form.querySelector('[name="nomor"]').value = "999";
    form.querySelector('[name="nama_indikator"]').value = "Indikator Uji";
    pilihOpsi(wadah, "kategori", "ISV");
    pilihOpsi(wadah, "kelompok", "Transformasi Sosial");
    pilihOpsi(wadah, "kelompok_makro", "Non-Makro");

    await act(async () => form.requestSubmit());

    expect(buat).toHaveBeenCalledTimes(1);
    expect(buat.mock.calls[0][0].get("id_indikator")).toBe("ISV-999");
  });

  it("menahan kiriman yang kelompoknya belum dipilih", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      page_size: 25,
    });
    const buat = vi
      .spyOn(endpoints, "buatIndikatorAdmin")
      .mockResolvedValue({ status: "DIBUAT" });
    render(<IndikatorManager />);
    await act(async () => {});
    await act(async () =>
      wadah.querySelector('[data-uji="tombol-tambah"]').click(),
    );

    const form = wadah.querySelector('[data-uji="form-indikator"]');
    form.querySelector('[name="id_indikator"]').value = "ISV-999";
    form.querySelector('[name="nomor"]').value = "999";
    form.querySelector('[name="nama_indikator"]').value = "Indikator Uji";
    pilihOpsi(wadah, "kategori", "ISV");

    await act(async () => form.requestSubmit());

    expect(buat).not.toHaveBeenCalled();
    expect(wadah.textContent).toContain("Kelompok");
  });

  it("memanggil hapusIndikatorAdmin saat tombol hapus ditekan dan dikonfirmasi", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [baris],
      total: 1,
      page: 1,
      page_size: 25,
    });
    const hapus = vi
      .spyOn(endpoints, "hapusIndikatorAdmin")
      .mockResolvedValue({ status: "DIHAPUS" });
    render(<IndikatorManager />);
    await act(async () => {});

    const tombolHapus = wadah.querySelector('[data-uji="hapus-ISV-999"]');
    expect(tombolHapus.disabled).toBe(false);
    await act(async () => tombolHapus.click());
    expect(document.body.textContent).toContain("Hapus indikator?");
    await act(async () =>
      document.body.querySelector(".indicator-confirm-delete").click(),
    );

    expect(hapus).toHaveBeenCalledWith("ISV-999", true);
  });

  it("mengambil detail lengkap sebelum membuka form edit", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [baris],
      total: 1,
      page: 1,
      page_size: 25,
    });
    const detail = vi
      .spyOn(endpoints, "detailIndikatorAdmin")
      .mockResolvedValue({
        ...baris,
        metadata: { definisi: "Definisi tersimpan" },
      });
    render(<IndikatorManager />);
    await act(async () => {});

    await act(async () =>
      wadah.querySelector('[data-uji="edit-ISV-999"]').click(),
    );

    expect(detail).toHaveBeenCalledWith("ISV-999");
    const form = wadah.querySelector('[data-uji="form-indikator"]');
    expect(form.querySelector('[name="definisi"]').value).toBe(
      "Definisi tersimpan",
    );
    // kategori/nomor jadi input hidden saat edit supaya tetap ikut terkirim.
    expect(form.querySelector('[name="kategori"]').type).toBe("hidden");
  });

  it('mengirim bulan rilis sebagai "3,9" saat periodisitas semesteran disimpan', async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [baris],
      total: 1,
      page: 1,
      page_size: 25,
    });
    vi.spyOn(endpoints, "detailIndikatorAdmin").mockResolvedValue({
      ...baris,
      kelompok: "Transformasi Sosial",
      kelompok_makro: "Non-Makro",
      periodisitas: "SEMESTERAN",
      bulan_rilis: [3, 9],
      metadata: {},
    });
    const perbarui = vi
      .spyOn(endpoints, "perbaruiIndikatorAdmin")
      .mockResolvedValue({ status: "DIPERBARUI" });
    render(<IndikatorManager />);
    await act(async () => {});
    await act(async () =>
      wadah.querySelector('[data-uji="edit-ISV-999"]').click(),
    );

    const form = wadah.querySelector('[data-uji="form-indikator"]');
    expect(form.querySelector('[name="periodisitas"]').value).toBe(
      "SEMESTERAN",
    );
    expect(
      [...form.querySelectorAll('[name="bulan_rilis_bagian"]')].map(
        (x) => x.value,
      ),
    ).toEqual(["3", "9"]);

    await act(async () => form.requestSubmit());

    const kiriman = perbarui.mock.calls[0][1];
    expect(kiriman.get("bulan_rilis")).toBe("3,9");
    expect(kiriman.getAll("bulan_rilis_bagian")).toEqual([]);
  });

  it("menolak bulan rilis yang terisi sebagian sebelum mengirim", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockResolvedValue({
      data: [baris],
      total: 1,
      page: 1,
      page_size: 25,
    });
    vi.spyOn(endpoints, "detailIndikatorAdmin").mockResolvedValue({
      ...baris,
      kelompok: "Transformasi Sosial",
      kelompok_makro: "Non-Makro",
      periodisitas: "SEMESTERAN",
      bulan_rilis: null,
      metadata: {},
    });
    const perbarui = vi
      .spyOn(endpoints, "perbaruiIndikatorAdmin")
      .mockResolvedValue({ status: "DIPERBARUI" });
    render(<IndikatorManager />);
    await act(async () => {});
    await act(async () =>
      wadah.querySelector('[data-uji="edit-ISV-999"]').click(),
    );

    const form = wadah.querySelector('[data-uji="form-indikator"]');
    form.querySelectorAll('[name="bulan_rilis_bagian"]')[0].value = "3";
    await act(async () => form.requestSubmit());

    expect(perbarui).not.toHaveBeenCalled();
    expect(wadah.textContent).toContain(
      "Isi semua bulan rilis atau kosongkan semuanya",
    );
  });
});

describe("pesanGalat", () => {
  it("meratakan detail 422 FastAPI (daftar objek) jadi satu kalimat", () => {
    const galat = {
      detail: [
        {
          loc: ["body", "tahun_terakhir"],
          msg: "Input should be a valid integer",
          type: "int_parsing",
        },
        { loc: ["body", "nomor"], msg: "Field required", type: "missing" },
      ],
    };
    expect(pesanGalat(galat, "cadangan")).toBe(
      "Input should be a valid integer; Field required",
    );
  });

  it("meneruskan detail berupa teks apa adanya", () => {
    expect(
      pesanGalat({ detail: "Kategori harus ISV atau IUP" }, "cadangan"),
    ).toBe("Kategori harus ISV atau IUP");
  });

  it("jatuh ke pesan cadangan bila galat tidak punya bentuk yang dikenal", () => {
    expect(pesanGalat({}, "cadangan")).toBe("cadangan");
    expect(pesanGalat(undefined, "cadangan")).toBe("cadangan");
  });
});

describe("IndikatorManager galat", () => {
  it("menampilkan galat 422 sebagai teks, bukan merender objek", async () => {
    vi.spyOn(endpoints, "daftarIndikatorAdmin").mockRejectedValue({
      detail: [
        {
          loc: ["body", "tahun_terakhir"],
          msg: "Input should be a valid integer",
        },
      ],
    });
    render(<IndikatorManager />);
    await act(async () => {});
    expect(wadah.textContent).toContain("Input should be a valid integer");
  });
});
