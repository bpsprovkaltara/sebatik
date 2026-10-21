/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import InsightPage from "./InsightPage";
import * as endpoints from "../api/endpoints";

vi.mock("../api/endpoints", () => ({ insight: vi.fn() }));
vi.mock("../components/layout/Topbar", () => ({ Topbar: () => null }));
vi.mock("../components/layout/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("../components/maps/KaltaraMap", () => ({ KaltaraMap: () => null }));
vi.mock("../components/home/CardRail", () => ({
  CardRail: ({ children, className }) => (
    <div className={className}>{children}</div>
  ),
}));
vi.mock("../components/charts/VizPanel", () => ({
  VizPanel: ({ label, table }) => (
    <section aria-label={label}>
      {table?.rows.map((row) => (
        <output key={row.key}>{row.tahun ?? "Belum tersedia"}</output>
      ))}
    </section>
  ),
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

const response = {
  wilayah_opsi: [
    { kode: "65", nama: "Kalimantan Utara" },
    { kode: "6501", nama: "Bulungan" },
  ],
  indikator_makro: [
    {
      id_indikator: "ISV-001",
      nama_indikator: "Satu",
      nilai: 0,
      tahun: 2025,
      satuan: "%",
    },
    {
      id_indikator: "ISV-002",
      nama_indikator: "Dua",
      nilai: 2,
      tahun: 2025,
      satuan: "%",
    },
  ],
  indikator_aktif: {
    id_indikator: "ISV-001",
    nama_indikator: "Satu",
    kode_indikator: "1",
    tahun: 2025,
    satuan: "%",
  },
  series: [{ tahun: 2025, nilai: 0, growth: null }],
  perbandingan_wilayah: [
    { kode: "6501", nama: "Bulungan", nilai: null, status: "BELUM_ADA_DATA" },
  ],
};

let container;
let root;

function LocationProbe() {
  return <output data-location="">{useLocation().search}</output>;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  endpoints.insight.mockResolvedValue(response);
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
        <InsightPage />
        <LocationProbe />
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("Insight Wilayah", () => {
  it("membawa filter ke mode lain saat API belum menjawab", async () => {
    endpoints.insight.mockReturnValue(new Promise(() => {}));
    await renderAt("/insight?indikator=ISV-001&tahun=2024&wilayah_kode=6501");
    expect(
      container
        .querySelector("nav[aria-label='Mode evaluasi'] a[href^='#/analitik']")
        .getAttribute("href"),
    ).toBe("#/analitik?indikator=ISV-001&tahun=2024&wilayah_kode=6501");
  });

  it("memakai judul, remah roti, dan tidak menulis pilihan default", async () => {
    await renderAt("/insight?indikator=SALAH&foo=x");
    expect(container.querySelector("h1").textContent).toBe("Insight Wilayah");
    expect(
      container
        .querySelector("nav[aria-label='Remah roti'] a")
        .getAttribute("href"),
    ).toBe("#/");
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=SALAH&foo=x",
    );
    expect(endpoints.insight).toHaveBeenCalledTimes(1);
    await act(async () => {
      container.querySelectorAll(".macro-selector button")[1].click();
      await Promise.resolve();
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=ISV-002",
    );
  });

  it("memakai query valid setelah opsi dimuat tanpa mengganti URL", async () => {
    await renderAt("/insight?indikator=ISV-002&wilayah_kode=6501");
    expect(endpoints.insight).toHaveBeenCalledWith({
      indikator_id: "ISV-002",
      wilayah_kode: "6501",
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=ISV-002&wilayah_kode=6501",
    );
  });

  it("menampilkan perubahan angka secara netral tanpa arah baik terverifikasi", async () => {
    endpoints.insight.mockResolvedValue({
      ...response,
      indikator_makro: [
        { ...response.indikator_makro[0], perubahan: 5 },
        response.indikator_makro[1],
      ],
      series: [{ ...response.series[0], growth: 5 }],
    });
    await renderAt("/insight");
    expect(
      container.querySelector(".macro-selector small.growth-flat").textContent,
    ).toContain("↑");
    expect(
      container.querySelector(".series-cards small.growth-flat").textContent,
    ).toContain("↑ 5%");
  });

  it("tidak mengarang tahun untuk wilayah tanpa data", async () => {
    await renderAt("/insight");
    expect(
      container.querySelector(".series-cards small.growth-flat").textContent,
    ).toBe("Belum tersedia");
    expect(
      container.querySelector(
        "[aria-label='Perbandingan Kabupaten/Kota'] output",
      ).textContent,
    ).toBe("Belum tersedia");
  });
});
