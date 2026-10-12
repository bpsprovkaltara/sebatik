/* @vitest-environment node */
import { describe, expect, it } from "vitest";

import { periodeBelumDipilih } from "./usulan";

describe("periodeBelumDipilih", () => {
  const berkala = [{ periode: 1, label: "Maret" }];

  it("menahan usulan berkala yang periodenya belum dipilih", () => {
    expect(
      periodeBelumDipilih({
        jenis: "realisasi",
        pilihanPeriode: berkala,
        periode: "",
      }),
    ).toBe(true);
  });

  it("meloloskan periode yang sudah dipilih", () => {
    expect(
      periodeBelumDipilih({
        jenis: "realisasi",
        pilihanPeriode: berkala,
        periode: "1",
      }),
    ).toBe(false);
  });

  it("tidak menuntut periode untuk indikator tahunan", () => {
    expect(
      periodeBelumDipilih({
        jenis: "realisasi",
        pilihanPeriode: [],
        periode: "",
      }),
    ).toBe(false);
  });

  it("tidak menuntut periode untuk nilai target", () => {
    expect(
      periodeBelumDipilih({
        jenis: "target",
        pilihanPeriode: berkala,
        periode: "",
      }),
    ).toBe(false);
  });
});
