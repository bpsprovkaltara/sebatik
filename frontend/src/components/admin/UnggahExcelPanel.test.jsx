/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";

import { UnggahExcelPanel, pesanGalatUnggah } from "./UnggahExcelPanel";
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

const DIFF = {
  indikator_baru: ["ISV-003"],
  indikator_hilang: [],
  nilai_berubah: [
    { id: "ISV-003", tahun: 2024, jenis: "realisasi", lama: null, baru: 42 },
  ],
  nilai_konflik: [
    {
      id: "ISV-001",
      tahun: 2023,
      jenis: "realisasi",
      lama: 777,
      baru: 1,
      usulan_id: 9,
    },
  ],
  ringkasan: { indikator: 86, nilai_dimuat: 1, nilai_dilindungi: 1 },
};

/* `requestSubmit()` menjalankan constraint validation, dan input file yang
   `required` dianggap kosong oleh jsdom meski `files` sudah dipalsukan — jadi
   event submit dikirim langsung. */
function kirimForm(form) {
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

function pasangBerkas(input) {
  const berkas = new File(["xx"], "basis.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  Object.defineProperty(input, "files", {
    value: [berkas],
    configurable: true,
  });
  return berkas;
}

describe("UnggahExcelPanel", () => {
  it("menampilkan riwayat sebagai log waktu, bukan status persetujuan", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({
      data: [
        {
          id: 1,
          nama_file_asli: "basis.xlsx",
          status: "DISETUJUI",
          diunggah_pada: "2026-08-27T02:15:00Z",
          diterapkan_pada: "2026-08-27T02:20:00Z",
          nilai_dimuat: 659,
          nilai_dilindungi: 1,
          oleh: "admin",
        },
      ],
    });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});
    expect(wadah.textContent).toContain("basis.xlsx");
    expect(wadah.textContent).toContain("659 nilai dimuat");
    expect(wadah.textContent).toContain("1 dilindungi");
    expect(wadah.textContent).not.toContain("MENUNGGU_PERSETUJUAN");
  });

  it("menandai unggahan yang belum diterapkan", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({
      data: [
        {
          id: 2,
          nama_file_asli: "antre.xlsx",
          status: "MENUNGGU_PERSETUJUAN",
          diunggah_pada: "2026-08-27T02:15:00Z",
          diterapkan_pada: null,
          nilai_dimuat: null,
          nilai_dilindungi: null,
          oleh: "admin",
        },
      ],
    });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});
    expect(wadah.textContent).toContain("belum diterapkan");
  });

  it("mengirim berkas ke pratinjauUnggahan dan menampilkan tabel konflik", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({ data: [] });
    const pratinjau = vi
      .spyOn(endpoints, "pratinjauUnggahan")
      .mockResolvedValue({ id: 7, diff: DIFF });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );

    expect(pratinjau).toHaveBeenCalledTimes(1);
    expect(pratinjau.mock.calls[0][0].get("file").name).toBe("basis.xlsx");
    expect(wadah.querySelector('[data-uji="tabel-konflik"]')).toBeTruthy();
    expect(wadah.textContent).toContain("hasil verifikasi #9");
    expect(wadah.textContent).toContain("NILAI DILINDUNGI");
  });

  it("menampilkan kolom Periode dan nilai teks apa adanya (rilis semester/triwulan)", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "pratinjauUnggahan").mockResolvedValue({
      id: 8,
      diff: {
        ...DIFF,
        nilai_berubah: [
          {
            id: "IUP-028",
            tahun: 2025,
            jenis: "realisasi",
            periode: 1,
            lama: null,
            baru: 3.9,
          },
          {
            id: "IUP-028",
            tahun: 2025,
            jenis: "realisasi",
            periode: 2,
            lama: null,
            baru: 3.85,
          },
          // Baris tahunan berteks yang digantikan rilis periode: `baru` None,
          // `lama` teks asli — keduanya harus tampil apa adanya, bukan NaN.
          {
            id: "IUP-028",
            tahun: 2025,
            jenis: "realisasi",
            periode: null,
            lama: "3.9;3.85",
            baru: null,
          },
        ],
        nilai_konflik: [],
        ringkasan: { ...DIFF.ringkasan, nilai_dilindungi: 0 },
      },
    });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );

    const tabel = wadah.querySelector('[data-uji="tabel-berubah"]');
    expect(tabel.textContent).toContain("Periode");
    const baris = [...tabel.querySelectorAll("tbody tr")];
    expect(baris).toHaveLength(3);
    expect(baris[0].textContent).toContain("1");
    expect(baris[1].textContent).toContain("2");
    // Baris tahunan memakai label periode; nilai baru yang kosong tidak
    // disamarkan sebagai nol atau tanda hubung.
    expect(baris[2].textContent).toContain("Tahunan");
    expect(baris[2].textContent).toContain("3.9;3.85");
    expect(baris[2].textContent).toContain("Belum tersedia");
    expect(tabel.textContent).not.toContain("NaN");
  });

  it("menyembunyikan tabel konflik saat tidak ada konflik", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "pratinjauUnggahan").mockResolvedValue({
      id: 7,
      diff: {
        ...DIFF,
        nilai_konflik: [],
        ringkasan: { ...DIFF.ringkasan, nilai_dilindungi: 0 },
      },
    });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );

    expect(wadah.querySelector('[data-uji="tabel-konflik"]')).toBeNull();
    expect(wadah.querySelector('[data-uji="tabel-berubah"]')).toBeTruthy();
  });

  it("memanggil setujuiUnggahan dengan id pratinjau setelah dikonfirmasi", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "pratinjauUnggahan").mockResolvedValue({
      id: 7,
      diff: DIFF,
    });
    const setujui = vi
      .spyOn(endpoints, "setujuiUnggahan")
      .mockResolvedValue({ status: "DISETUJUI" });
    const selesai = vi.fn();
    render(<UnggahExcelPanel onNotify={() => {}} onSelesai={selesai} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );
    await act(async () =>
      wadah.querySelector('[data-uji="tombol-setujui"]').click(),
    );
    expect(setujui).not.toHaveBeenCalled();
    await act(async () =>
      document.querySelector('[data-uji="konfirmasi-setujui"]').click(),
    );

    expect(setujui).toHaveBeenCalledWith(7);
    expect(selesai).toHaveBeenCalled();
  });

  it("tidak memanggil setujuiUnggahan bila konfirmasi dibatalkan", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "pratinjauUnggahan").mockResolvedValue({
      id: 7,
      diff: DIFF,
    });
    const setujui = vi
      .spyOn(endpoints, "setujuiUnggahan")
      .mockResolvedValue({ status: "DISETUJUI" });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );
    await act(async () =>
      wadah.querySelector('[data-uji="tombol-setujui"]').click(),
    );
    await act(async () =>
      document.querySelector('[role="alertdialog"] button').click(),
    );

    expect(setujui).not.toHaveBeenCalled();
  });

  it("melaporkan galat 422 sebagai teks lewat onNotify", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "pratinjauUnggahan").mockRejectedValue({
      detail: "Master harus berisi tepat 86 ID unik",
    });
    const notify = vi.fn();
    render(<UnggahExcelPanel onNotify={notify} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );

    expect(notify).toHaveBeenCalledWith(
      "Master harus berisi tepat 86 ID unik",
      "warning",
    );
    // Pesan juga muncul DI DALAM panel; notice puncak halaman terlalu jauh.
    expect(wadah.querySelector('[data-uji="kabar"]').textContent).toContain(
      "86 ID unik",
    );
  });

  it("Batal menolak unggahan di server lalu memuat ulang riwayat", async () => {
    const riwayat = vi
      .spyOn(endpoints, "riwayatUnggahan")
      .mockResolvedValue({ data: [] });
    vi.spyOn(endpoints, "pratinjauUnggahan").mockResolvedValue({
      id: 7,
      diff: DIFF,
    });
    const tolak = vi
      .spyOn(endpoints, "tolakUnggahan")
      .mockResolvedValue({ status: "DITOLAK" });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'));
    await act(async () =>
      kirimForm(wadah.querySelector('[data-uji="form-unggah"]')),
    );
    await act(async () =>
      wadah.querySelector('[data-uji="tombol-batal"]').click(),
    );

    expect(tolak).toHaveBeenCalledWith(7, "Dibatalkan admin saat pratinjau");
    expect(riwayat).toHaveBeenCalledTimes(2);
    expect(wadah.querySelector('[data-uji="pratinjau"]')).toBeNull();
  });

  it("menampilkan unggahan ditolak beserta alasannya", async () => {
    vi.spyOn(endpoints, "riwayatUnggahan").mockResolvedValue({
      data: [
        {
          id: 4,
          nama_file_asli: "lama.xlsx",
          status: "DITOLAK",
          diunggah_pada: "2026-09-13T02:15:00Z",
          diterapkan_pada: null,
          nilai_dimuat: null,
          nilai_dilindungi: null,
          oleh: "admin",
          alasan_penolakan: "Digantikan unggahan #9",
          ditolak_pada: "2026-09-13T03:00:00Z",
        },
      ],
    });
    render(<UnggahExcelPanel onNotify={() => {}} />);
    await act(async () => {});
    const sel = wadah.querySelector('[data-uji="status-unggahan-4"]');
    expect(sel.textContent).toContain("ditolak — Digantikan unggahan #9");
    expect(wadah.textContent).not.toContain("belum diterapkan");
  });
});

describe("pesanGalatUnggah", () => {
  it("meratakan daftar galat 422 jadi satu kalimat", () => {
    const galat = {
      detail: [
        { msg: "Field required" },
        { msg: "Input should be a valid integer" },
      ],
    };
    expect(pesanGalatUnggah(galat, "cadangan")).toBe(
      "Field required; Input should be a valid integer",
    );
  });

  it("jatuh ke cadangan bila bentuk galat tidak dikenal", () => {
    expect(pesanGalatUnggah({}, "cadangan")).toBe("cadangan");
  });
});
