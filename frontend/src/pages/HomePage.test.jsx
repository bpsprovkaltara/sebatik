/* @vitest-environment jsdom */
/* HomePage menguji kontrak urutan dan jaringan Beranda.

   Urutan berubah pada redesign portal statistik (2026-10, keputusan pemilik:
   arah SingStat/ONS, data lebih dulu). Pita judul + kotak cari + pintu tugas,
   lalu angka terbaru → kelengkapan → sasaran visi → direktori kerangka.
   Sebelumnya (tiket 04) ketersediaan mendahului angka makro.

   Kontrak jaringan tiket 04 tetap: satu permintaan data beranda per muatan
   (tahun muatan tidak ditulis balik ke state), permintaan ulang tahun hanya
   setelah pilihan pengguna, tanpa gambar hero. Daftar indikator untuk kotak
   cari baru diminta setelah pengunjung mulai mencari. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { tekan, tick } from "../test-utils/radix";

const beranda = vi.fn();
const indikatorExplorer = vi.fn();
vi.mock("../api/endpoints", () => ({
  beranda: (p) => beranda(p),
  indikatorExplorer: () => indikatorExplorer(),
}));
vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ token: null, profil: null, keluar: vi.fn() }),
}));

import HomePage from "./HomePage";

const makro = (id, nilai) => ({
  id_indikator: id,
  nama_indikator: `Indikator ${id}`,
  kode_indikator: id,
  satuan: "Persen (%)",
  tahun: 2025,
  nilai,
  nilai_teks: null,
  target: 5,
  target_teks: null,
  perubahan: nilai === null ? null : -0.2,
  arah_perubahan: nilai === null ? "TIDAK_ADA_DATA" : "TURUN",
  label_periode: nilai === null ? null : "2025",
  pembanding_label: nilai === null ? null : "2024",
  keterangan: nilai === null ? "Data belum tersedia pada tahun dipilih" : null,
});

const FIXTURE = {
  tahun: 2025,
  tahun_tersedia: [2024, 2025],
  ketersediaan_tahunan: [
    { tahun: 2024, terisi: 40, total: 86, persentase: 46.5 },
    { tahun: 2025, terisi: 52, total: 86, persentase: 60.5 },
  ],
  indikator_makro: [makro("ISV-004", 6.1), makro("ISV-005", null)],
  sasaran_visi: [
    { ...makro("ISV-001", null), arah_pembangunan: "Pendapatan per kapita" },
  ],
  ketersediaan_kelompok: [
    {
      kode: "sasaran_visi",
      label: "Sasaran Visi",
      jumlah_kelompok: 1,
      kelompok: [
        { nama: "Pendapatan", jumlah_indikator: 3, id_indikator: ["ISV-001"] },
      ],
    },
    {
      kode: "arah_ie",
      label: "Arah Pembangunan",
      jumlah_kelompok: 1,
      kelompok: [
        { nama: "Ekonomi Hijau", jumlah_indikator: 2, id_indikator: ["IUP-9"] },
      ],
    },
  ],
};

let container, root;
beforeEach(() => {
  beranda.mockReset();
  beranda.mockResolvedValue({ ...FIXTURE });
  indikatorExplorer.mockReset();
  indikatorExplorer.mockResolvedValue({
    data: [
      {
        kelompok: "Transformasi Sosial",
        indikator: [
          { id_indikator: "ISV-004", nama_indikator: "Tingkat kemiskinan" },
          { id_indikator: "IUP-028", nama_indikator: "Tingkat pengangguran" },
        ],
      },
    ],
  });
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

/* Urutan bagian utama sesuai posisi dokumen (compareDocumentPosition), bukan
   sekadar keberadaan — tes ini gagal bila sebuah bagian pindah tempat. */
const urutan = () => {
  const simpul = [
    container.querySelector("section.bx-hero"),
    container.querySelector("nav.bx-services"),
    container.querySelector("#bx-angka"),
    container.querySelector("#bx-lengkap"),
    container.querySelector("#bx-isv"),
    container.querySelector("#bx-direktori"),
  ];
  expect(simpul.every(Boolean)).toBe(true);
  for (let i = 0; i < simpul.length - 1; i++)
    expect(
      simpul[i].compareDocumentPosition(simpul[i + 1]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  return simpul;
};

const ketik = async (input, teks) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(input, teks);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await tick();
    await tick();
  });
};

describe("HomePage", () => {
  it("memuat beranda: tepat satu permintaan, tanpa putaran ulang tahun", async () => {
    await render();
    expect(beranda).toHaveBeenCalledTimes(1);
    expect(beranda.mock.calls[0][0]).toEqual({ tahun: "" });
    expect(indikatorExplorer).not.toHaveBeenCalled();
  });

  it("pintu tugas di pita judul dengan empat tujuan, lalu bagian data berurutan", async () => {
    await render();
    const [, pintu] = urutan();
    const tautan = [...pintu.querySelectorAll("a.bx-service")];
    expect(tautan.map((a) => a.querySelector("b").textContent)).toEqual([
      "Jelajah Indikator",
      "Evaluasi Capaian",
      "Mutu Data",
      "Ruang Kerja",
    ]);
    expect(tautan.map((a) => a.getAttribute("href"))).toEqual([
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

  it("kosong ditulis Belum tersedia, bukan nol", async () => {
    await render();
    const kartu = [...container.querySelectorAll(".bx-figure")];
    expect(kartu[0].querySelector(".bx-figure-value").textContent).toContain(
      "6,1",
    );
    expect(kartu[1].querySelector(".bx-figure-value").textContent).toBe(
      "Belum tersedia",
    );
    const sel = container.querySelector(".bx-table td");
    expect(sel.textContent).toBe("Belum tersedia");
    expect(container.querySelector(".bx-figures").textContent).not.toMatch(
      /\b0%/,
    );
  });

  it("tahun muatan tampil di pemilih tanpa memicu permintaan", async () => {
    await render();
    const pemicu = container.querySelector(".bx-year button");
    expect(pemicu.textContent).toContain("2025");
    expect(beranda).toHaveBeenCalledTimes(1);
  });

  it("permintaan ulang hanya setelah pilihan pengguna", async () => {
    await render();
    await tekan(container.querySelector(".bx-year button"), "Enter");
    const opsi = [...document.querySelectorAll('[role="option"]')].find(
      (x) => x.textContent === "2024",
    );
    await act(async () => {
      opsi.click();
      await tick();
      await tick();
    });
    expect(beranda).toHaveBeenCalledTimes(2);
    expect(beranda.mock.calls[1][0]).toEqual({ tahun: "2024" });
  });

  it("kotak cari memuat daftar saat dipakai dan menyarankan indikator", async () => {
    await render();
    const input = container.querySelector(".bx-search input");
    await ketik(input, "kemis");
    expect(indikatorExplorer).toHaveBeenCalledTimes(1);
    const saran = [...container.querySelectorAll(".bx-search-item")];
    expect(saran.map((x) => x.querySelector("span").textContent)).toEqual([
      "Tingkat kemiskinan",
    ]);
    await ketik(input, "zzz");
    expect(container.querySelector(".bx-search-note").textContent).toContain(
      "Tidak ada indikator yang cocok",
    );
  });

  it("kartu kembar ISV/IUP digabung, angka pengisi celah ditandai periodenya", async () => {
    beranda.mockResolvedValue({
      ...FIXTURE,
      indikator_makro: [
        { ...makro("ISV-004", 5.54), nama_indikator: "Tingkat kemiskinan" },
        { ...makro("IUP-014", 5.54), nama_indikator: "Tingkat kemiskinan" },
      ],
      sasaran_visi: [
        {
          ...makro("ISV-002", 33.47),
          label_periode: "2024",
          arah_pembangunan: "Pendapatan",
        },
      ],
    });
    await render();
    const kartu = [...container.querySelectorAll(".bx-figure")];
    expect(kartu).toHaveLength(1);
    expect(kartu[0].querySelector(".bx-figure-meta").textContent).toContain(
      "ISV-004 · IUP-014",
    );
    const sel = container.querySelector(".bx-table td small");
    expect(sel.className).toBe("is-older");
    expect(sel.textContent).toBe("2024");
  });

  it("direktori: panah kanan memindah tab dan isinya", async () => {
    await render();
    const tab = () => [...container.querySelectorAll('[role="tab"]')];
    expect(tab()[0].getAttribute("aria-selected")).toBe("true");
    await act(async () => {
      tab()[0].dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    expect(tab()[1].getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tab()[1]);
    expect(container.querySelector(".bx-topics").textContent).toContain(
      "Ekonomi Hijau",
    );
  });
});
