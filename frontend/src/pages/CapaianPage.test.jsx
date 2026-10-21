/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CapaianPage from "./CapaianPage";
import * as endpoints from "../api/endpoints";

vi.mock("../api/endpoints", () => ({
  capaianExplorer: vi.fn(),
  capaianExplorerDetail: vi.fn(),
}));
vi.mock("../components/layout/Topbar", () => ({
  Topbar: () => <nav aria-label="Navigasi utama">Navigasi</nav>,
}));
vi.mock("../components/layout/SiteFooter", () => ({
  SiteFooter: () => <footer>Kaki halaman</footer>,
}));
vi.mock("../components/ui/combobox", () => ({
  Combobox: ({ id, value, options, onChange, ariaLabel }) => (
    <select
      id={id}
      value={value}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

const config = {
  indikator: [
    {
      id_indikator: "001",
      kode_indikator: "ISV-1",
      nama_indikator: "Indikator Satu",
      kelompok: "Ekonomi",
    },
    {
      id_indikator: "002",
      kode_indikator: "ISV-2",
      nama_indikator: "Indikator Dua",
      kelompok: "Ekonomi",
    },
  ],
  kelompok: ["Ekonomi"],
  wilayah: [{ kode: "65", nama: "Kalimantan Utara" }],
};

const detail = {
  kategori: "ISV",
  kode_indikator: "ISV-1",
  nama_indikator: "Indikator Satu",
  kelompok: "Ekonomi",
  arah_target: null,
  tahun: 2025,
  tahun_tersedia: [2024, 2025],
  tahun_target_analisis: 2029,
  label_periode: "2025",
  satuan: "%",
  nilai_tahun: 0,
  target_2029: null,
  target_2045: 25,
  progres_2029: null,
  series: [
    { tahun: 2024, nilai: 0, target: null, growth: null },
    { tahun: 2025, nilai: 0, target: null, growth: 0 },
  ],
  projection: [
    { tahun: 2024, realisasi: 0, jalur_target: null },
    { tahun: 2025, realisasi: 0, jalur_target: null },
  ],
  insight: "Data terverifikasi.",
};

let container;
let root;

function LocationProbe() {
  const location = useLocation();
  return <output data-location="">{location.search}</output>;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  endpoints.capaianExplorer.mockResolvedValue(config);
  endpoints.capaianExplorerDetail.mockResolvedValue(detail);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function renderAt(path) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <CapaianPage />
        <LocationProbe />
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("halaman Evaluasi Capaian", () => {
  it("membawa filter ke mode lain saat opsi belum menjawab", async () => {
    endpoints.capaianExplorer.mockReturnValue(new Promise(() => {}));
    await renderAt("/capaian?indikator=ISV-001&tahun=2024&wilayah_kode=6501");
    expect(
      container
        .querySelector("nav[aria-label='Mode evaluasi'] a[href^='#/insight']")
        .getAttribute("href"),
    ).toBe("#/insight?indikator=ISV-001&tahun=2024&wilayah_kode=6501");
  });

  it("memakai judul dan remah roti serta tidak menulis default ke URL", async () => {
    await renderAt("/capaian");
    expect(container.querySelector("h1").textContent).toBe("Evaluasi Capaian");
    expect(
      container
        .querySelector("nav[aria-label='Remah roti'] a")
        .getAttribute("href"),
    ).toBe("#/");
    expect(container.querySelector("[data-location]").textContent).toBe("");
    expect(endpoints.capaianExplorerDetail).toHaveBeenCalledTimes(1);
    expect(endpoints.capaianExplorerDetail).toHaveBeenCalledWith("001", {
      tahun: "",
      wilayah_kode: "65",
    });
    expect(container.textContent).toContain("Belum tersedia");
    expect(container.textContent).toContain("0%");
    expect(
      container.querySelector(".achievement-number .bx-figure").textContent,
    ).toContain("Target 2029: Belum tersedia");
    await act(async () => {
      container
        .querySelector(
          "section[aria-label='Perubahan Tahunan'] .viz-panel-disclosure",
        )
        .click();
    });
    const rows = container.querySelectorAll(
      "section[aria-label='Perubahan Tahunan'] tbody tr",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("2025");
    expect(rows[0].textContent).toContain("Belum tersedia");
  });

  it("membuang parameter asing dan nilai tidak valid saat pengguna memilih filter", async () => {
    await renderAt("/capaian?indikator=xxx&tahun=2000&wilayah_kode=xx&foo=bar");
    expect(container.querySelector("[data-location]").textContent).toContain(
      "foo=bar",
    );
    await act(async () => {
      const select = container.querySelector("#capaian-indikator");
      select.value = "002";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=002",
    );
  });

  it("memakai query valid tanpa mengganti URL saat muat awal", async () => {
    await renderAt("/capaian?indikator=002&tahun=2024&wilayah_kode=65");
    expect(endpoints.capaianExplorerDetail).toHaveBeenCalledWith("002", {
      tahun: "2024",
      wilayah_kode: "65",
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=002&tahun=2024&wilayah_kode=65",
    );
  });
});
