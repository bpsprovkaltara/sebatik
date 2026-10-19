/* @vitest-environment jsdom */
/* AnalysisNav adalah navigasi antar tiga mode evaluasi (Capaian, Insight
   wilayah, Analitik lanjutan). Kontrak publiknya: label nav mode evaluasi,
   aria-current hanya pada mode aktif, dan tautan hanya membawa kunci query
   yang sah (indikator/tahun/wilayah_kode) dengan nilai yang benar berisi. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { AnalysisNav } from "./AnalysisNav";
import { RUTE } from "../../lib/rute";

import "../../test-utils/radix";

let container, root;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
const render = (element) => act(() => root.render(element));

const tautan = () => [...container.querySelectorAll("nav a")];

describe("AnalysisNav", () => {
  it("merender tiga mode dengan nav berlabel Mode evaluasi", () => {
    render(<AnalysisNav active={RUTE.capaian} />);
    const nav = container.querySelector("nav");
    expect(nav.getAttribute("aria-label")).toBe("Mode evaluasi");
    expect(tautan().map((a) => a.textContent.trim())).toEqual([
      "Capaian",
      "Insight wilayah",
      "Analitik lanjutan",
    ]);
  });

  it("hanya mode aktif yang membawa aria-current", () => {
    render(<AnalysisNav active={RUTE.insight} />);
    const aktif = tautan().filter(
      (a) => a.getAttribute("aria-current") === "page",
    );
    expect(aktif).toHaveLength(1);
    expect(aktif[0].getAttribute("href")).toContain(RUTE.insight);
  });

  it("membawa kunci valid dengan nilai berisi dan terurut", () => {
    render(
      <AnalysisNav
        active={RUTE.capaian}
        params={{
          wilayah_kode: "6500",
          indikator: "ISV-001",
          tahun: "2025",
        }}
      />,
    );
    expect(tautan()[0].getAttribute("href")).toBe(
      `#${RUTE.capaian}?indikator=ISV-001&tahun=2025&wilayah_kode=6500`,
    );
  });

  it("tidak membawa kunci di luar whitelist", () => {
    render(
      <AnalysisNav
        active={RUTE.capaian}
        params={{ indikator: "ISV-001", halaman: 3, status: "aktif" }}
      />,
    );
    expect(tautan()[0].getAttribute("href")).toBe(
      `#${RUTE.capaian}?indikator=ISV-001`,
    );
  });

  it("membiarkan nilai kosong dan nol sesuai kontrak query", () => {
    render(
      <AnalysisNav
        active={RUTE.analitik}
        params={{ tahun: "", wilayah_kode: null, indikator: 0 }}
      />,
    );
    // String "0" tetap ditulis — angka nol nilai yang sah, bukan kekosongan.
    expect(tautan()[2].getAttribute("href")).toBe(
      `#${RUTE.analitik}?indikator=0`,
    );
  });

  it("tanpa params menghasilkan tautan bersih tanpa tanda tanya", () => {
    render(<AnalysisNav active={RUTE.capaian} />);
    expect(tautan()[0].getAttribute("href")).toBe(`#${RUTE.capaian}`);
  });
});
