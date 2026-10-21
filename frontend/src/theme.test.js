/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";

import { chartTheme, sinkronkanWarnaBrowser, warnaTema } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.querySelector('meta[name="theme-color"]')?.remove();
});

describe("warna tema portal", () => {
  it("mengubah triplet token menjadi warna CSS lengkap untuk chart dan browser", () => {
    const nilai = {
      "--card": " 0 0% 100% ",
      "--border": " 210 19% 89% ",
      "--muted-foreground": " 210 19% 34% ",
      "--input": " 210 19% 89% ",
      "--foreground": " 210 29% 13% ",
    };
    vi.spyOn(globalThis, "getComputedStyle").mockReturnValue({
      getPropertyValue: (nama) => nilai[nama] || "",
    });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);

    expect(warnaTema("--card")).toBe("hsl(0 0% 100%)");
    expect(chartTheme()).toMatchObject({
      surface: "hsl(0 0% 100%)",
      grid: "hsl(210 19% 89%)",
      axis: "hsl(210 19% 34%)",
      motion: 0,
    });
    sinkronkanWarnaBrowser();
    expect(meta.content).toBe("hsl(0 0% 100%)");
  });
});
