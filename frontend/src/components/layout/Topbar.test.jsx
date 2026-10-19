/* @vitest-environment jsdom */
/* Topbar menguji kontrak navigasi tiket 04: desktop NavigationMenu dan mobile
   Sheet dirender dari NAV_LINKS yang sama; Sheet tertutup tidak meninggalkan
   isinya di DOM (tanpa forceMount), membuka memfokuskan tautan pertama,
   Escape menutup dan mengembalikan fokus ke pemicu, serta aria-controls pada
   pemicu dikelola Radix, bukan ditulis tangan. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Topbar } from "./Topbar";
import { NAV_LINKS } from "./navigasi";
import { RUTE } from "../../lib/rute";
import { tick, tekan } from "../../test-utils/radix";

/* Topbar hanya membaca status auth/tema; konteks aslinya melakukan fetch dan
   menulis atribut dokumen yang bukan objek pengujian ini. */
vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ token: null, profil: null, keluar: vi.fn() }),
}));
vi.mock("../../theme", () => ({ useTheme: () => ["terang", vi.fn()] }));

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

const labelSumber = () => NAV_LINKS.map((item) => item.label);
const pemicuSheet = () =>
  container.querySelector("button.nav-toggle[aria-label='Menu navigasi']");

describe("sumber tunggal navigasi", () => {
  it("desktop dan Sheet merender label yang sama dari NAV_LINKS", async () => {
    render(<Topbar active={RUTE.beranda} />);
    const desktop = [
      ...container.querySelectorAll("nav[aria-label='Navigasi utama'] a"),
    ]
      .slice(0, NAV_LINKS.length)
      .map((a) => a.textContent.trim());
    expect(desktop).toEqual(labelSumber());

    await act(async () => {
      pemicuSheet().click();
      await tick();
      await tick();
    });
    const seluler = [
      ...document.querySelectorAll("nav[aria-label='Navigasi seluler'] a"),
    ]
      .slice(0, NAV_LINKS.length)
      .map((a) => a.textContent.trim());
    expect(seluler).toEqual(labelSumber());
  });

  it("item Evaluasi menyala di capaian, insight, dan analitik", async () => {
    for (const rute of [RUTE.capaian, RUTE.insight, RUTE.analitik]) {
      render(<Topbar active={rute} />);
      const aktif = container.querySelector(
        "nav[aria-label='Navigasi utama'] a[aria-current='page']",
      );
      expect(aktif.textContent.trim()).toBe("Evaluasi");
      act(() => root.render(null));
    }
  });

  it("slot auth sebelum login bernama Ruang Kerja menuju halaman masuk", () => {
    render(<Topbar active={RUTE.beranda} />);
    const auth = container.querySelector(
      "nav[aria-label='Navigasi utama'] .nav-auth",
    );
    expect(auth.textContent.trim()).toBe("Ruang Kerja");
    expect(auth.getAttribute("href")).toBe(`#${RUTE.masuk}`);
  });
});

describe("Sheet seluler", () => {
  it("tertutup: isi tidak ada di DOM dan pemicu tidak menunjuk kontrol", () => {
    render(<Topbar active={RUTE.beranda} />);
    expect(
      document.querySelector("nav[aria-label='Navigasi seluler']"),
    ).toBeNull();
    expect(pemicuSheet().getAttribute("aria-expanded")).toBe("false");
  });

  it("buka: memfokuskan tautan pertama dan pemicu memegang relasi controls", async () => {
    render(<Topbar active={RUTE.beranda} />);
    await act(async () => {
      pemicuSheet().click();
      await tick();
      await tick();
    });
    const pemicu = pemicuSheet();
    expect(pemicu.getAttribute("aria-expanded")).toBe("true");
    /* aria-controls ditulis Radix dan menunjuk ke isi yang benar-benar ada —
      bukan nilai yang di-hard-code komponen. */
    const idKontrol = pemicu.getAttribute("aria-controls");
    expect(idKontrol).toBeTruthy();
    expect(document.getElementById(idKontrol)).not.toBeNull();

    const nav = document.querySelector("nav[aria-label='Navigasi seluler']");
    expect(document.activeElement).toBe(nav.querySelector("a"));
  });

  it("Escape menutup dan mengembalikan fokus ke pemicu; isi lepas dari tab order", async () => {
    render(<Topbar active={RUTE.beranda} />);
    await act(async () => {
      pemicuSheet().click();
      await tick();
      await tick();
    });
    await tekan(document.activeElement, "Escape");
    expect(
      document.querySelector("nav[aria-label='Navigasi seluler']"),
    ).toBeNull();
    expect(document.activeElement).toBe(pemicuSheet());
  });
});
