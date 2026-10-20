/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DetailPage from "./DetailPage";
import * as endpoints from "../api/endpoints";

vi.mock("../api/endpoints", () => ({ detailIndikator: vi.fn() }));
vi.mock("../components/layout/Topbar", () => ({ Topbar: () => null }));
vi.mock("../components/layout/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("../components/charts/VizPanel", () => ({
  VizPanel: ({ label }) => <section aria-label={label} />,
}));

const item = {
  id_indikator: "ISV-001",
  nama_indikator: "Indikator Uji",
  kategori: "ISV",
  kelompok: "Sasaran Visi",
  arah_baik: null,
  satuan: "%",
  nilai_terakhir: 0,
  tahun_terakhir_realisasi: 2025,
  target_tahun_sama: 10,
  tren: [
    { tahun: 2024, nilai: 2 },
    { tahun: 2025, nilai: 0 },
  ],
  nilai: [
    { tahun: 2025, jenis: "realisasi", nilai: 0, sumber_sheet: "Uji" },
    { tahun: 2025, jenis: "target", nilai: 10, sumber_sheet: "Uji" },
  ],
  metadata: {},
};

let container;
let root;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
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

async function renderAt(id) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/detail/${id}`]}>
        <Routes>
          <Route path="/detail/:id" element={<DetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
}

describe("Detail Indikator", () => {
  it("menampilkan nilai nol dan nama indikator di pita judul", async () => {
    endpoints.detailIndikator.mockResolvedValue(item);
    await renderAt("ISV-001");
    expect(container.querySelector("h1").textContent).toBe("Indikator Uji");
    expect(container.querySelector(".detail-latest").textContent).toContain(
      "0%",
    );
    expect(container.querySelector(".detail-latest").textContent).toContain(
      "Target 2025: 10%",
    );
  });

  it("menolak id tidak sah tanpa permintaan API", async () => {
    await renderAt("tidak-sah");
    expect(container.textContent).toContain("Indikator tidak ditemukan");
    expect(endpoints.detailIndikator).not.toHaveBeenCalled();
  });

  it("menampilkan tidak ditemukan untuk respons 404", async () => {
    endpoints.detailIndikator.mockRejectedValue({ status: 404 });
    await renderAt("ISV-999");
    expect(container.textContent).toContain("Indikator tidak ditemukan");
  });

  it("menyembunyikan detail API pada kegagalan dan dapat mencoba lagi", async () => {
    endpoints.detailIndikator
      .mockRejectedValueOnce(new Error("alamat database privat"))
      .mockResolvedValueOnce(item);
    await renderAt("ISV-001");
    expect(container.textContent).toContain("Rincian belum dapat dimuat");
    expect(container.textContent).not.toContain("alamat database privat");
    await act(async () => {
      container.querySelector("button").click();
      await Promise.resolve();
    });
    expect(container.querySelector("h1").textContent).toBe("Indikator Uji");
    expect(endpoints.detailIndikator).toHaveBeenCalledTimes(2);
  });
});
