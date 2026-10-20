/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { VizPanel } from "./VizPanel";

let container;
let root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("panel visualisasi", () => {
  it("tabel disclosure menampilkan data yang diberikan dan membedakan kosong dari nol", () => {
    act(() =>
      root.render(
        <VizPanel
          label="Tren Realisasi"
          summary="Realisasi per tahun."
          tableLabel="Lihat data tren"
          table={{
            columns: [
              { key: "tahun", label: "Tahun", numeric: true },
              { key: "realisasi", label: "Realisasi" },
              { key: "target", label: "Target" },
            ],
            rows: [{ key: 2025, tahun: 2025, realisasi: 0, target: null }],
          }}
        >
          <div>Grafik realisasi</div>
        </VizPanel>,
      ),
    );
    expect(container.querySelector("h2").textContent).toBe("Tren Realisasi");
    expect(container.querySelector(".viz-panel-summary").textContent).toBe(
      "Realisasi per tahun.",
    );
    act(() => container.querySelector(".viz-panel-disclosure").click());
    expect(container.querySelector("table").textContent).toContain(
      "20250Belum tersedia",
    );
    expect(
      container.querySelector("tbody th").classList.contains("viz-numeric"),
    ).toBe(true);
    expect(
      container.querySelector("thead th").classList.contains("viz-numeric"),
    ).toBe(true);
  });

  it("kontrol grafik seluler mengubah status ekspansi", () => {
    act(() =>
      root.render(
        <VizPanel label="Perubahan Tahunan" collapseChartOnMobile>
          <div>Grafik</div>
        </VizPanel>,
      ),
    );
    const toggle = container.querySelector(".viz-panel-mobile-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    act(() => toggle.click());
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector(".viz-panel-chart").textContent).toBe(
      "Grafik",
    );
  });
});
