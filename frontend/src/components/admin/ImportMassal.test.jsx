/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";

import { ImportMassal, pesanGalatMassal } from "./ImportMassal";
import * as endpoints from "../../api/endpoints";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let wadah;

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

const OPERATOR = { peran: "OPERATOR", wilayah_kode: "6501" };
const VERIFIKATOR = { peran: "VERIFIKATOR", wilayah_kode: "65" };

const BATCH = {
  id: 3,
  wilayah_kode: "6501",
  nama_file_asli: "pemenuhan.xlsx",
  status: "MENUNGGU_VERIFIKASI",
  diunggah_pada: "2026-09-02T02:15:00Z",
  diputus_pada: null,
  jumlah_bukti: 1,
  ringkasan: { baris: 86, nilai: 214, berubah: 31, ketersediaan: 86 },
  alasan_penolakan: null,
  oleh: "operator.6501.1",
};

const DETAIL = {
  id: 3,
  wilayah_kode: "6501",
  nama_file_asli: "pemenuhan.xlsx",
  status: "MENUNGGU_VERIFIKASI",
  alasan_penolakan: null,
  diff: {
    wilayah: "6501",
    nilai_baru: [{ id: "ISV-002", tahun: 2024, jenis: "realisasi", nilai: 5 }],
    nilai_berubah: [
      {
        id: "ISV-001",
        tahun: 2025,
        jenis: "realisasi",
        lama: 95,
        baru: 96.5,
        asal: "usulan#12",
      },
    ],
    ketersediaan_baru: [{ id: "ISV-001", status: "TERSEDIA", sumber: "BPS" }],
    ringkasan: { baris: 86, nilai: 214, berubah: 31, ketersediaan: 86 },
  },
};

/* `requestSubmit()` menjalankan constraint validation, dan input file yang
   `required` dianggap kosong oleh jsdom meski `files` sudah dipalsukan. */
function kirimForm(form) {
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

function pasangBerkas(input, nama, tipe) {
  const berkas = new File(["xx"], nama, { type: tipe });
  Object.defineProperty(input, "files", {
    value: [berkas],
    configurable: true,
  });
  return berkas;
}

describe("pesanGalatMassal", () => {
  it("merangkai detail 422 berupa daftar objek menjadi satu kalimat", () => {
    expect(
      pesanGalatMassal({ detail: [{ msg: "a" }, { msg: "b" }] }, "cadangan"),
    ).toBe("a; b");
    expect(
      pesanGalatMassal({ detail: "Sheet 6501 tidak ditemukan" }, "cadangan"),
    ).toBe("Sheet 6501 tidak ditemukan");
    expect(pesanGalatMassal({}, "cadangan")).toBe("cadangan");
  });
});

describe("ImportMassal — operator", () => {
  it("menawarkan unduhan template dan borang unggah", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({ data: [] });
    render(<ImportMassal me={OPERATOR} />);
    await act(async () => {});

    expect(wadah.querySelector('[data-uji="tombol-template"]')).toBeTruthy();
    expect(
      wadah.querySelector('[data-uji="input-berkas-massal"]'),
    ).toBeTruthy();
    expect(wadah.querySelector('[data-uji="input-bukti-massal"]')).toBeTruthy();
    expect(wadah.textContent).toContain("Belum ada berkas massal");
  });

  it("menolak unggahan tanpa bukti sebelum menembak API", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({ data: [] });
    const unggah = vi
      .spyOn(endpoints, "unggahUsulanMassal")
      .mockResolvedValue({ id: 1 });
    render(<ImportMassal me={OPERATOR} />);
    await act(async () => {});

    pasangBerkas(
      wadah.querySelector('[data-uji="input-berkas-massal"]'),
      "pemenuhan.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-massal"]')),
    );

    expect(unggah).not.toHaveBeenCalled();
    expect(
      wadah.querySelector('[data-uji="kabar-massal"]').textContent,
    ).toContain("Bukti pendukung wajib");
  });

  it("mengirim berkas beserta bukti lalu memuat ulang riwayat", async () => {
    const daftar = vi
      .spyOn(endpoints, "daftarUsulanMassal")
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValue({ data: [BATCH] });
    const unggah = vi
      .spyOn(endpoints, "unggahUsulanMassal")
      .mockResolvedValue({ id: 3, diff: DETAIL.diff });
    render(<ImportMassal me={OPERATOR} />);
    await act(async () => {});

    pasangBerkas(
      wadah.querySelector('[data-uji="input-berkas-massal"]'),
      "pemenuhan.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    pasangBerkas(
      wadah.querySelector('[data-uji="input-bukti-massal"]'),
      "surat.pdf",
      "application/pdf",
    );
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-massal"]')),
    );

    expect(unggah).toHaveBeenCalledTimes(1);
    expect(unggah.mock.calls[0][0].get("berkas").name).toBe("pemenuhan.xlsx");
    expect(unggah.mock.calls[0][0].getAll("bukti")).toHaveLength(1);
    expect(daftar).toHaveBeenCalledTimes(2);
    expect(wadah.textContent).toContain("batch #3");
    expect(wadah.textContent).toContain("214 nilai · 31 berubah");
  });

  it("menampilkan alasan penolakan pada riwayat batch", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({
      data: [
        { ...BATCH, status: "DITOLAK", alasan_penolakan: "angka tidak cocok" },
      ],
    });
    render(<ImportMassal me={OPERATOR} />);
    await act(async () => {});
    expect(wadah.textContent).toContain("Alasan: angka tidak cocok");
    expect(wadah.querySelector('[data-uji="lihat-batch"]')).toBeNull();
  });

  it("operator provinsi tidak mendapat form unggah dan diberi arahan", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({ data: [] });
    render(
      <ImportMassal
        me={{ peran: "OPERATOR", wilayah_kode: "65" }}
        onNotify={() => {}}
      />,
    );
    await act(async () => {});
    expect(wadah.querySelector('[data-uji="form-massal"]')).toBeNull();
    expect(wadah.querySelector('[data-uji="tombol-template"]')).toBeNull();
    expect(
      wadah.querySelector('[data-uji="massal-khusus-kabkota"]'),
    ).toBeTruthy();
  });
});

describe("ImportMassal — verifikator", () => {
  it("tidak menampilkan borang unggah, hanya antrean", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({
      data: [BATCH],
    });
    render(<ImportMassal me={VERIFIKATOR} />);
    await act(async () => {});

    expect(wadah.querySelector('[data-uji="form-massal"]')).toBeNull();
    expect(wadah.textContent).toContain("Antrean batch");
    expect(wadah.textContent).toContain("pemenuhan.xlsx");
  });

  it("membuka pratinjau diff lalu menyetujui seluruh berkas", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({
      data: [BATCH],
    });
    vi.spyOn(endpoints, "detailUsulanMassal").mockResolvedValue(DETAIL);
    vi.spyOn(endpoints, "buktiUsulanMassal").mockResolvedValue({
      data: [
        {
          id: 1,
          nama_file: "surat.pdf",
          mime_type: "application/pdf",
          ukuran: 10,
        },
      ],
    });
    const putuskan = vi
      .spyOn(endpoints, "verifikasiUsulanMassal")
      .mockResolvedValue({ status: "DISETUJUI" });
    render(<ImportMassal me={VERIFIKATOR} />);
    await act(async () => {});

    const tombol = [...wadah.querySelectorAll("button")].find(
      (b) => b.textContent === "Lihat pratinjau",
    );
    await act(async () => tombol.click());

    expect(
      document.querySelector('[data-uji="pratinjau-massal"]'),
    ).toBeTruthy();
    expect(
      document.querySelector('[data-uji="tabel-massal-berubah"]'),
    ).toBeTruthy();
    expect(
      document.querySelector('[data-uji="tabel-massal-baru"]'),
    ).toBeTruthy();
    expect(document.body.textContent).toContain("usulan#12");
    expect(document.body.textContent).toContain("surat.pdf");
    const ringkasan = document.querySelector('[data-uji="ringkasan-massal"]');
    expect(
      [...ringkasan.querySelectorAll("div")].find((node) =>
        node.textContent.includes("NILAI VALID"),
      ).textContent,
    ).toBe("214NILAI VALID");
    expect(
      [...ringkasan.querySelectorAll("div")].find((node) =>
        node.textContent.includes("POTENSI KONFLIK"),
      ).textContent,
    ).toBe("1POTENSI KONFLIK");
    /* Baris yang benar-benar baru tidak boleh diklaim berasal dari master/ETL. */
    const barisBaru = document.querySelector(
      '[data-uji="tabel-massal-baru"] tbody tr',
    );
    expect(barisBaru.textContent).not.toContain("master/ETL");
    expect(barisBaru.cells[3].textContent).toBe("Belum tersedia");

    expect(
      document.querySelector('[data-uji="tombol-setujui-massal"]').disabled,
    ).toBe(true);
    await act(async () => document.querySelector('[role="checkbox"]').click());
    await act(async () =>
      document.querySelector('[data-uji="tombol-setujui-massal"]').click(),
    );
    expect(putuskan).toHaveBeenCalledTimes(1);
    expect(putuskan.mock.calls[0][0]).toBe(3);
    expect(putuskan.mock.calls[0][1].get("keputusan")).toBe("DISETUJUI");
  });

  it("menolak batch hanya bila alasan diisi", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({
      data: [BATCH],
    });
    vi.spyOn(endpoints, "detailUsulanMassal").mockResolvedValue(DETAIL);
    vi.spyOn(endpoints, "buktiUsulanMassal").mockResolvedValue({ data: [] });
    const putuskan = vi
      .spyOn(endpoints, "verifikasiUsulanMassal")
      .mockResolvedValue({ status: "DITOLAK" });
    render(<ImportMassal me={VERIFIKATOR} />);
    await act(async () => {});

    const tombol = [...wadah.querySelectorAll("button")].find(
      (b) => b.textContent === "Lihat pratinjau",
    );
    await act(async () => tombol.click());

    const radios = document.querySelectorAll('input[name="keputusan-massal"]');
    await act(async () => radios[1].click());
    expect(
      document.querySelector('[data-uji="tombol-tolak-massal"]').disabled,
    ).toBe(true);
    expect(putuskan).not.toHaveBeenCalled();

    await act(async () => {
      const textarea = document.querySelector(".portal-review-reason textarea");
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      ).set.call(textarea, "angka tidak cocok");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () =>
      document.querySelector('[data-uji="tombol-tolak-massal"]').click(),
    );
    expect(putuskan).toHaveBeenCalledTimes(1);
    expect(putuskan.mock.calls[0][1].get("alasan")).toBe("angka tidak cocok");
  });

  it("menahan keputusan ganda dan mempertahankan pilihan saat server gagal", async () => {
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({
      data: [BATCH],
    });
    vi.spyOn(endpoints, "detailUsulanMassal").mockResolvedValue(DETAIL);
    vi.spyOn(endpoints, "buktiUsulanMassal").mockResolvedValue({ data: [] });
    let gagal;
    const putuskan = vi
      .spyOn(endpoints, "verifikasiUsulanMassal")
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            gagal = reject;
          }),
      )
      .mockResolvedValueOnce({ status: "DISETUJUI" });
    render(<ImportMassal me={VERIFIKATOR} />);
    await act(async () => {});
    await act(async () =>
      wadah.querySelector('[data-uji="lihat-batch"]').click(),
    );
    const dialog = document.querySelector('[role="dialog"]');
    act(() => dialog.querySelector('[role="checkbox"]').click());
    const setujui = dialog.querySelector('[data-uji="tombol-setujui-massal"]');
    act(() => {
      setujui.click();
      setujui.click();
    });
    expect(putuskan).toHaveBeenCalledTimes(1);
    expect(dialog.getAttribute("data-state")).toBe("open");
    expect(
      [...dialog.querySelectorAll("button")].find(
        (node) => node.textContent === "Tutup",
      ).disabled,
    ).toBe(true);

    await act(async () => gagal(new Error("Koneksi terputus")));
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    expect(
      dialog.querySelector('[role="checkbox"]').getAttribute("data-state"),
    ).toBe("checked");
    expect(dialog.textContent).toContain("Koneksi terputus");
    await act(async () =>
      dialog.querySelector('[data-uji="tombol-setujui-massal"]').click(),
    );
    expect(putuskan).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("mereset keputusan ketika berpindah batch", async () => {
    const kedua = { ...BATCH, id: 4, nama_file_asli: "kedua.xlsx" };
    vi.spyOn(endpoints, "daftarUsulanMassal").mockResolvedValue({
      data: [BATCH, kedua],
    });
    vi.spyOn(endpoints, "detailUsulanMassal").mockImplementation((id) =>
      Promise.resolve({
        ...DETAIL,
        id,
        nama_file_asli: id === 3 ? "pemenuhan.xlsx" : "kedua.xlsx",
      }),
    );
    vi.spyOn(endpoints, "buktiUsulanMassal").mockResolvedValue({ data: [] });
    render(<ImportMassal me={VERIFIKATOR} />);
    await act(async () => {});
    await act(async () =>
      wadah
        .querySelector('[data-uji="batch-3"] [data-uji="lihat-batch"]')
        .click(),
    );
    act(() =>
      document.querySelectorAll('input[name="keputusan-massal"]')[1].click(),
    );
    act(() => {
      const textarea = document.querySelector(".portal-review-reason textarea");
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      ).set.call(textarea, "Alasan awal");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() =>
      [...document.querySelector('[role="dialog"]').querySelectorAll("button")]
        .find((node) => node.textContent === "Tutup")
        .click(),
    );
    await act(async () =>
      wadah
        .querySelector('[data-uji="batch-4"] [data-uji="lihat-batch"]')
        .click(),
    );
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog.textContent).toContain("Pratinjau batch #4");
    expect(
      dialog.querySelectorAll('input[name="keputusan-massal"]')[0].checked,
    ).toBe(true);
    expect(
      dialog.querySelector('[role="checkbox"]').getAttribute("data-state"),
    ).toBe("unchecked");
    expect(dialog.querySelector(".portal-review-reason textarea")).toBeNull();
  });
});
