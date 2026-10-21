/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ValidityPage from "./ValidityPage";
import * as endpoints from "../api/endpoints";

vi.mock("../api/endpoints", () => ({
  validitas: vi.fn(),
  metadataIndikator: vi.fn(),
}));
vi.mock("../auth", () => ({ useToken: () => null }));
vi.mock("../components/layout/Topbar", () => ({ Topbar: () => null }));
vi.mock("../components/layout/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("../components/ui/combobox", () => ({
  Combobox: ({ id, value, onChange, options }) => (
    <select
      id={id}
      value={value}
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

let container;
let root;
beforeEach(() => {
  vi.useFakeTimers();
  endpoints.validitas.mockResolvedValue({
    wilayah_opsi: [{ kode: "65", nama: "Kalimantan Utara" }],
    data: [
      {
        id_indikator: "ISV-001",
        nama_indikator: "Indikator Uji",
        instansi_pengampu: "BPS",
        terverifikasi_pada: null,
        diperbarui_pada: null,
        status_indikator: "BELUM TERSEDIA",
        metadata_tersedia: false,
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
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Mutu Data", () => {
  it("menampilkan judul, remah roti, dan enam field pada tabel serta kartu", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ValidityPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      vi.advanceTimersByTime(180);
      await Promise.resolve();
    });
    expect(container.querySelector("h1").textContent).toBe("Mutu Data");
    expect(
      container.querySelector("nav[aria-label='Remah roti']").textContent,
    ).toContain("Beranda");
    expect(container.querySelectorAll(".validity-table tbody tr")).toHaveLength(
      1,
    );
    const mobile = container.querySelector(".portal-validity-mobile");
    expect(mobile.querySelectorAll("dt")).toHaveLength(5);
    expect(mobile.querySelector(".portal-validity-name").textContent).toBe(
      "Indikator Uji",
    );
    expect(mobile.textContent).toContain("ISV-001");
    expect(mobile.textContent).toContain("BPS");
    expect(mobile.textContent).toContain("Belum diverifikasi");
    expect(mobile.textContent).toContain("Belum ada pembaruan");
    expect(mobile.textContent).toContain("BELUM TERSEDIA");
    expect(
      mobile.querySelector("button[aria-label='Lihat metadata Indikator Uji']"),
    ).not.toBeNull();
  });
});
