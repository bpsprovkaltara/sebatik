/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";

import { PilihanPeriode } from "./PilihanPeriode";
import { bukaSmartSelect, pilihOpsi } from "../../test-utils/smartSelect";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let wadah;

function render(element) {
  wadah = document.createElement("div");
  document.body.appendChild(wadah);
  root = createRoot(wadah);
  act(() => root.render(element));
  return wadah;
}

afterEach(() => {
  if (root) act(() => root.unmount());
  wadah?.remove();
  root = undefined;
});

describe("PilihanPeriode", () => {
  it("menyembunyikan pilihan untuk nilai tahunan dan mengirim periode kosong", () => {
    render(<PilihanPeriode pilihan={[]} value="" onChange={() => {}} />);
    expect(wadah.querySelector(".smart-select")).toBeNull();
    expect(wadah.querySelector('input[name="periode"]').value).toBe("");
  });

  it('memakai label dari server apa adanya — bulan saja, tanpa "Semester"', () => {
    const pilihan = [
      { periode: 1, label: "Maret" },
      { periode: 2, label: "September" },
    ];
    render(<PilihanPeriode pilihan={pilihan} value="" onChange={() => {}} />);
    bukaSmartSelect(wadah, "periode");
    const label = [
      ...document.querySelectorAll('.smart-select-popup [role="option"]'),
    ].map((x) => x.textContent);
    expect(label).toEqual(["Maret", "September"]);
    expect(
      document.querySelector(".smart-select-popup").textContent,
    ).not.toContain("Semester");
  });

  it("meneruskan urutan periode yang dipilih", () => {
    const ubah = vi.fn();
    render(
      <PilihanPeriode
        pilihan={[
          { periode: 1, label: "Semester 1" },
          { periode: 2, label: "Semester 2" },
        ]}
        value=""
        onChange={ubah}
      />,
    );
    pilihOpsi(wadah, "periode", "Semester 2");
    expect(ubah).toHaveBeenCalledWith("2");
  });
});
