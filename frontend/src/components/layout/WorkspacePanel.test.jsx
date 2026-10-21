/* @vitest-environment jsdom */
/* Berkas ini perlu DOM, sementara berkas uji lain di proyek ini murni logika.
   Lingkungannya disebut di sini, per berkas, supaya `vitest run` tetap berjalan
   apa adanya tanpa memaksa seluruh proyek memuat jsdom.

   WorkspacePanel memakai Reveal yang menggantungkan diri pada IntersectionObserver,
   yang tidak ada di jsdom. Pengamat itu diganti tiruan supaya yang diperiksa
   adalah hal yang benar-benar bisa salah: apakah ambang yang diminta pemanggil
   benar-benar sampai ke pengamat. Tes Reveal sendiri ikut pindah ke module
   motion/Reveal.test.jsx bersama komponennya. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { WorkspacePanel } from "./WorkspacePanel";
import { SECTION_REVEAL } from "../motion/Reveal";

let observed;
class FakeObserver {
  constructor(callback, options) {
    this.callback = callback;
    observed.push({ options, targets: [] });
  }
  observe(node) {
    observed[observed.length - 1].targets.push(node);
  }
  unobserve() {}
  disconnect() {}
}

let container, root;
beforeEach(() => {
  observed = [];
  globalThis.IntersectionObserver = FakeObserver;
  globalThis.matchMedia =
    globalThis.matchMedia ||
    (() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

const render = (element) => act(() => root.render(element));

describe("WorkspacePanel", () => {
  it("ikut meneruskan `observe`, bukan menelannya", () => {
    render(
      <WorkspacePanel title="Judul" observe={SECTION_REVEAL}>
        isi
      </WorkspacePanel>,
    );
    expect(observed[0].options.rootMargin).toBe(SECTION_REVEAL.rootMargin);
  });
});
