/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AnalyticsPage from "./AnalyticsPage";
import * as endpoints from "../api/endpoints";

vi.mock("../api/endpoints", () => ({
  capaian: vi.fn(),
  peringkat: vi.fn(),
  gap: vi.fn(),
  selisihTahunan: vi.fn(),
  korelasi: vi.fn(),
}));
vi.mock("../components/layout/Topbar", () => ({ Topbar: () => null }));
vi.mock("../components/layout/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("../components/charts/VizPanel", () => ({
  VizPanel: ({ label, summary, footer }) => (
    <section aria-label={label}>
      {summary}
      {footer}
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

const cards = [
  { id_indikator: "ISV-001", nama_indikator: "Satu", satuan: "%" },
  { id_indikator: "ISV-002", nama_indikator: "Dua", satuan: "%" },
];

let container;
let root;

function LocationProbe() {
  return <output data-location="">{useLocation().search}</output>;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  endpoints.capaian.mockResolvedValue({ data: cards });
  endpoints.peringkat.mockResolvedValue({ perbaikan_terbesar: [] });
  endpoints.gap.mockResolvedValue({});
  endpoints.selisihTahunan.mockResolvedValue({ arah_baik: null, data: [] });
  endpoints.korelasi.mockResolvedValue({ n: 3, pearson: null, data: [] });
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
        <AnalyticsPage />
        <LocationProbe />
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("Analitik Lanjutan", () => {
  it("membawa filter ke mode lain saat daftar indikator belum menjawab", async () => {
    endpoints.capaian.mockReturnValue(new Promise(() => {}));
    await renderAt("/analitik?indikator=ISV-001&tahun=2024&wilayah_kode=6501");
    expect(
      container
        .querySelector("nav[aria-label='Mode evaluasi'] a[href^='#/capaian']")
        .getAttribute("href"),
    ).toBe("#/capaian?indikator=ISV-001&tahun=2024&wilayah_kode=6501");
  });

  it("menyembunyikan Pearson untuk kurang dari empat tahun dan menjaga URL awal", async () => {
    await renderAt("/analitik?indikator=SALAH&foo=x");
    expect(container.querySelector("h1").textContent).toBe("Analitik Lanjutan");
    expect(
      container.querySelector(
        "nav[aria-label='Remah roti'] [aria-current='page']",
      ).textContent,
    ).toBe("Analitik Lanjutan");
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=SALAH&foo=x",
    );
    expect(container.textContent).toContain("n = 3");
    expect(container.textContent).not.toContain("Pearson r =");
    await act(async () => {
      const select = container.querySelector("#analitik-indikator");
      select.value = "ISV-002";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
    });
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=ISV-002",
    );
  });

  it("menampilkan n, r, dan disclaimer untuk korelasi yang sah", async () => {
    endpoints.korelasi.mockResolvedValue({ n: 4, pearson: 0.75, data: [] });
    await renderAt("/analitik?indikator=ISV-002");
    expect(container.textContent).toContain("Pearson r = 0.75 · n = 4");
    expect(container.textContent).toContain(
      "tidak membuktikan hubungan sebab-akibat",
    );
    expect(container.querySelector("[data-location]").textContent).toBe(
      "?indikator=ISV-002",
    );
  });

  it("tidak menilai selisih sebagai perbaikan sebelum arah baik diverifikasi", async () => {
    endpoints.capaian.mockResolvedValue({
      data: [{ ...cards[0], arah_baik_terverifikasi: false }, cards[1]],
    });
    endpoints.selisihTahunan.mockResolvedValue({
      arah_baik: "NAIK",
      data: [{ tahun: 2025, selisih: 5, membaik: true }],
    });
    await renderAt("/analitik");
    expect(
      container.querySelector("[aria-label='Tren dan Selisih Tahunan']")
        .textContent,
    ).toContain("Perubahan ditampilkan netral");
  });
});
