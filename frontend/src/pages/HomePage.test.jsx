/* @vitest-environment jsdom */
/* HomePage menguji kontrak urutan dan jaringan tiket 04: pintu tugas
   langsung setelah hero lalu ketersediaan → makro → sasaran visi → kerangka;
   satu permintaan data beranda per muatan (tahun muatan tidak ditulis balik
   ke state); permintaan ulang tahun hanya setelah pilihan pengguna; dan
   tidak ada permintaan gambar hero. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { tick } from "../test-utils/radix";
import { pilihOpsi } from "../test-utils/smartSelect";

const beranda = vi.fn();
vi.mock("../api/endpoints", () => ({ beranda: (p) => beranda(p) }));
vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ token: null, profil: null, keluar: vi.fn() }),
}));
vi.mock("../theme", () => ({ useTheme: () => ["terang", vi.fn()] }));

import HomePage from "./HomePage";

const FIXTURE = {
  tahun: 2025,
  tahun_tersedia: [2024, 2025],
  ketersediaan_tahunan: [
    { tahun: 2024, terisi: 40, total: 86, persentase: 46.5 },
    { tahun: 2025, terisi: 52, total: 86, persentase: 60.5 },
  ],
  indikator_makro: [],
  sasaran_visi: [],
  ketersediaan_kelompok: [],
};

let container, root;
beforeEach(() => {
  beranda.mockReset();
  beranda.mockResolvedValue({ ...FIXTURE });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
const render = async () => {
  await act(async () => {
    root.render(<HomePage />);
    await tick();
    await tick();
  });
};

/* Urutan bagian utama sesuai dokumen posisi (compareDocumentPosition), bukan
   sekadar keberadaan — tes ini gagal bila sebuah bagian pindah tempat. */
const urutan = () => {
  const simpul = [
    container.querySelector("header.home-hero"),
    container.querySelector("nav.home-doors"),
    container.querySelector(".availability-tracker"),
    container.querySelector(".macro-section"),
    container.querySelector(".wave-band"),
    container.querySelector(".availability-section"),
  ];
  expect(simpul.every(Boolean)).toBe(true);
  for (let i = 0; i < simpul.length - 1; i++)
    expect(
      simpul[i].compareDocumentPosition(simpul[i + 1]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  return simpul;
};

describe("HomePage tiket 04", () => {
  it("memuat beranda: tepat satu permintaan, tanpa putaran ulang tahun", async () => {
    await render();
    /* Dulu tahun muatan ditulis balik ke state sehingga efek meminta ulang —
      dua permintaan tiap pembukaan. Data bercache tahun 2025 di fixture;
      setelah tiba, jumlah panggilan harus tetap satu. */
    expect(beranda).toHaveBeenCalledTimes(1);
    expect(beranda.mock.calls[0][0]).toEqual({ tahun: "" });
  });

  it("pintu tugas langsung setelah hero dengan empat tujuan", async () => {
    await render();
    const [, pintu] = urutan();
    const kartu = [...pintu.querySelectorAll(".home-door")];
    expect(kartu.map((a) => a.querySelector("b").textContent)).toEqual([
      "Jelajah indikator",
      "Evaluasi capaian",
      "Mutu data",
      "Ruang kerja",
    ]);
    expect(kartu.map((a) => a.getAttribute("href"))).toEqual([
      "#/indikator",
      "#/capaian",
      "#/validitas",
      "#/masuk",
    ]);
  });

  it("tidak merender gambar hero beranda", async () => {
    await render();
    expect(container.querySelector('img[src*="hero-beranda"]')).toBeNull();
  });

  it("tahun muatan tampil di pemilih tanpa memicu permintaan", async () => {
    await render();
    const kontrol = container.querySelector(
      ".year-picker .smart-select-control",
    );
    expect(kontrol.textContent).toContain("2025");
    expect(beranda).toHaveBeenCalledTimes(1);
  });

  it("permintaan ulang hanya setelah pilihan pengguna", async () => {
    await render();
    /* pilihOpsi memakai act sendiri; membungkusnya dalam act luar menunda
      flush React hingga sesudah helper mencari opsi (lihat catatan timing
      Radix/macrotugas di docs/development.md). */
    pilihOpsi(container, "tahun", "2024");
    await act(async () => {
      await tick();
      await tick();
    });
    expect(beranda).toHaveBeenCalledTimes(2);
    expect(beranda.mock.calls[1][0]).toEqual({ tahun: "2024" });
  });
});
