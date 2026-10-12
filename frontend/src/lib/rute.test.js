import { describe, expect, it } from "vitest";

import { RUTE, alihkanTautanLama, ke, keDenganQuery, keDetail } from "./rute";

describe("bentuk href", () => {
  it("menambahkan pagar di depan jalur", () => {
    expect(ke(RUTE.capaian)).toBe("#/capaian");
    expect(keDetail("ISV-001")).toBe("#/detail/ISV-001");
  });
});

describe("href berparameter", () => {
  it("menulis tiga key evaluasi yang valid", () => {
    expect(
      keDenganQuery(RUTE.capaian, {
        indikator: "ISV-001",
        tahun: "2025",
        wilayah_kode: "6500",
      }),
    ).toBe("#/capaian?indikator=ISV-001&tahun=2025&wilayah_kode=6500");
  });

  it("melewatkan nilai kosong, null, dan undefined; angka 0 tetap ditulis", () => {
    expect(
      keDenganQuery(RUTE.insight, {
        indikator: "",
        tahun: null,
        wilayah_kode: undefined,
        periode: 0,
      }),
    ).toBe("#/insight?periode=0");
  });

  it("mengurutkan key agar tautan stabil apa pun urutan penulisnya", () => {
    expect(
      keDenganQuery(RUTE.analitik, {
        wilayah_kode: "65",
        indikator: "IUP-001",
        tahun: "2024",
      }),
    ).toBe("#/analitik?indikator=IUP-001&tahun=2024&wilayah_kode=65");
  });

  it("tanpa tanda tanya bila tidak ada nilai yang ditulis", () => {
    expect(keDenganQuery(RUTE.validitas, {})).toBe("#/validitas");
    expect(keDenganQuery(RUTE.validitas, { indikator: "" })).toBe(
      "#/validitas",
    );
  });
});

describe("tautan lama", () => {
  it("memindahkan hash lama ke jalur baru", () => {
    expect(alihkanTautanLama("#capaian")).toBe("/capaian");
    expect(alihkanTautanLama("#beranda")).toBe("/");
  });

  it("memetakan dua pintu masuk ruang kerja ke satu rute", () => {
    expect(alihkanTautanLama("#login")).toBe("/masuk");
    expect(alihkanTautanLama("#admin")).toBe("/masuk");
  });

  it("mempertahankan id pada tautan detail", () => {
    expect(alihkanTautanLama("#detail/IUP-050")).toBe("/detail/IUP-050");
  });

  it("membiarkan tautan yang sudah berbentuk baru", () => {
    expect(alihkanTautanLama("#/capaian")).toBeNull();
    expect(alihkanTautanLama("")).toBeNull();
  });

  it("mengabaikan hash yang tidak dikenal", () => {
    expect(alihkanTautanLama("#entah")).toBeNull();
  });
});
