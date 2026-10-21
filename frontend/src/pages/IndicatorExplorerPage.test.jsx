/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import IndicatorExplorerPage from "./IndicatorExplorerPage";
import * as endpoints from "../api/endpoints";

vi.mock("../api/endpoints", () => ({
  indikatorExplorer: vi.fn(),
  indikatorExplorerDetail: vi.fn(),
}));
vi.mock("../components/layout/Topbar", () => ({ Topbar: () => null }));
vi.mock("../components/layout/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("../components/maps/KaltaraMap", () => ({ KaltaraMap: () => null }));
vi.mock("../components/charts/VizPanel", () => ({
  VizPanel: ({ label }) => <section aria-label={label} />,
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
  data: [
    {
      kelompok: "Sasaran Visi",
      jumlah: 1,
      indikator: [
        {
          id_indikator: "ISV-001",
          kode_indikator: "1",
          nama_indikator: "Satu",
          kategori: "ISV",
        },
      ],
    },
    {
      kelompok: "Transformasi Ekonomi",
      jumlah: 1,
      indikator: [
        {
          id_indikator: "IUP-001",
          kode_indikator: "1",
          nama_indikator: "Dua",
          kategori: "IUP",
        },
      ],
    },
  ],
};
const detail = {
  kategori: "ISV",
  kode_indikator: "1",
  nama_indikator: "Satu",
  arah_pembangunan: "Arah uji",
  sumber_data: "Sumber uji",
  satuan: "%",
  tahun: 2025,
  tahun_tersedia: [2024, 2025],
  wilayah: [
    { kode: "65", nama: "Kalimantan Utara", nilai: 0, status: "TERSEDIA" },
  ],
  series: [{ tahun: 2025, realisasi: 0, target: null, growth: null }],
};

let container;
let root;

function LocationProbe() {
  return <output data-location="">{useLocation().search}</output>;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  endpoints.indikatorExplorer.mockResolvedValue(config);
  endpoints.indikatorExplorerDetail.mockResolvedValue(detail);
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
        <IndicatorExplorerPage />
        <LocationProbe />
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("Jelajah Indikator", () => {
  it("tidak menulis default atau query tidak sah saat muat awal", async () => {
    await renderAt("/indikator?indikator=SALAH&foo=x");
    expect(container.querySelector("h1").textContent).toBe("Jelajah Indikator");
    expect(
      container.querySelector(
        "nav[aria-label='Remah roti'] [aria-current='page']",
      ).textContent,
    ).toBe("Jelajah Indikator");
    expect(endpoints.indikatorExplorerDetail).toHaveBeenCalledWith("ISV-001", {
      tahun: "",
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=SALAH&foo=x",
    );
    await act(async () => {
      container.querySelectorAll(".portal-topic")[1].click();
      await Promise.resolve();
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=IUP-001",
    );
  });

  it("memakai indikator dan tahun valid dari URL tanpa menggantinya", async () => {
    await renderAt("/indikator?indikator=IUP-001&tahun=2024");
    expect(endpoints.indikatorExplorerDetail).toHaveBeenCalledWith("IUP-001", {
      tahun: "2024",
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=IUP-001&tahun=2024",
    );
  });

  it("menampilkan arah angka tanpa warna penilaian ketika arah baik belum terverifikasi", async () => {
    endpoints.indikatorExplorerDetail.mockResolvedValue({
      ...detail,
      series: [{ ...detail.series[0], growth: 5 }],
    });
    await renderAt("/indikator");
    const perubahan = container.querySelector(
      ".series-cards small.growth-flat",
    );
    expect(perubahan.textContent).toContain("↑ 5%");
  });

  it("menjelaskan saat pertumbuhan belum tersedia", async () => {
    await renderAt("/indikator");
    expect(
      container.querySelector(".series-cards small.growth-flat").textContent,
    ).toBe("Belum tersedia");
  });
});
