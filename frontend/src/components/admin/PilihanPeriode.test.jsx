/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";

import { PilihanPeriode } from "./PilihanPeriode";
vi.mock("../ui/combobox", () => ({
  Combobox: ({ name, value, onChange, options }) => (
    <select
      name={name}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Pilih periode rilis</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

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
    expect(wadah.querySelector("select")).toBeNull();
    expect(wadah.querySelector('input[name="periode"]').value).toBe("");
  });

  it('memakai label dari server apa adanya — bulan saja, tanpa "Semester"', () => {
    const pilihan = [
      { periode: 1, label: "Maret" },
      { periode: 2, label: "September" },
    ];
    render(<PilihanPeriode pilihan={pilihan} value="" onChange={() => {}} />);
    const label = [...wadah.querySelectorAll("option")]
      .slice(1)
      .map((x) => x.textContent);
    expect(label).toEqual(["Maret", "September"]);
    expect(wadah.textContent).not.toContain("Semester");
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
    act(() => {
      const select = wadah.querySelector("select");
      select.value = "2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(ubah).toHaveBeenCalledWith("2");
  });
});
