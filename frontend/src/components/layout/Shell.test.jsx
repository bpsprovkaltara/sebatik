/* @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Shell } from "./Shell";
import { RUTE, ke } from "../../lib/rute";

vi.mock("./Topbar", () => ({
  Topbar: () => <nav aria-label="Navigasi utama">Navigasi</nav>,
}));
vi.mock("./SiteFooter", () => ({
  SiteFooter: () => <footer>Kaki halaman</footer>,
}));

let container;
let root;
let judulSemula;

beforeEach(() => {
  judulSemula = document.title;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.title = judulSemula;
});

const render = (element) => act(() => root.render(element));

describe("kerangka halaman portal", () => {
  it("menampilkan judul, pengantar, remah roti, landmark, dan judul tab", () => {
    render(
      <Shell
        active={RUTE.capaian}
        title="Evaluasi Capaian"
        subtitle="Pantau capaian indikator."
        breadcrumbs={[{ label: "Evaluasi", href: ke(RUTE.capaian) }]}
      >
        <p>Isi halaman</p>
      </Shell>,
    );

    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("h1").textContent).toBe("Evaluasi Capaian");
    expect(container.querySelector(".page-band p").textContent).toBe(
      "Pantau capaian indikator.",
    );
    const breadcrumb = container.querySelector("nav[aria-label='Remah roti']");
    expect(breadcrumb.querySelector("a").getAttribute("href")).toBe(
      ke(RUTE.beranda),
    );
    expect(breadcrumb.querySelector("[aria-current='page']").textContent).toBe(
      "Evaluasi Capaian",
    );
    expect(container.querySelector("main").textContent).toBe("Isi halaman");
    expect(
      container.querySelector("nav[aria-label='Navigasi utama']"),
    ).not.toBeNull();
    expect(container.querySelector("footer")).not.toBeNull();
    expect(document.title).toBe("Evaluasi Capaian");
  });

  it("mode ringkas tidak menampilkan pita judul", () => {
    render(
      <Shell active={RUTE.masuk} title="Ruang Kerja" bare>
        <p>Isi ruang kerja</p>
      </Shell>,
    );
    expect(container.querySelector(".page-band")).toBeNull();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("main.bare-main h1").textContent).toBe(
      "Ruang Kerja",
    );
    expect(document.title).toBe("Ruang Kerja");
  });
});
