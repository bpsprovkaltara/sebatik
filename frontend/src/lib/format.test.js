import { describe, expect, it } from "vitest";

import {
  dateText,
  enumeratedParts,
  growthTone,
  hasNumber,
  indicatorTitle,
  keteranganKartu,
  keteranganSatuan,
  labelPerubahan,
  satuanRingkas,
  softNumber,
  stripUnit,
  tanpaRilisTercatat,
  teksPerbandingan,
  valueLabel,
  valueTone,
} from "./format";

describe("valueLabel", () => {
  it("menampilkan kalimat ketika nilai belum ada", () => {
    expect(valueLabel(null, null, "Persen (%)")).toBe("Belum tersedia");
    expect(valueLabel(undefined, "Data dirahasiakan", "%")).toBe(
      "Data dirahasiakan",
    );
  });

  it("menempelkan persen tanpa spasi", () => {
    expect(valueLabel(7.5, null, "Persen (%)")).toBe("7,5%");
  });

  it("membaca indeks skala 0–100 sebagai poin", () => {
    expect(valueLabel(72, null, "Indeks (0–100)")).toBe("72 poin");
  });

  it("memberi spasi untuk satuan lain dan mengecilkan kata biasa", () => {
    expect(valueLabel(12, null, "Tahun")).toBe("12 tahun");
  });
});

describe("satuanRingkas", () => {
  it("meringkas persen dalam segala bentuknya", () => {
    for (const satuan of [
      "Persen (%)",
      "Persen (%) y-on-y",
      "Persen terhadap PDRB (%)",
      "Persen RT (%)",
    ]) {
      expect(satuanRingkas(satuan)).toBe("%");
    }
  });

  it("hanya indeks 0–100 yang dibaca poin", () => {
    expect(satuanRingkas("Indeks (0–100)")).toBe("poin");
    expect(satuanRingkas("Indeks / Poin (0–100)")).toBe("poin");
    expect(satuanRingkas("Indeks (0–1)")).toBe("");
    expect(satuanRingkas("Indeks / Skor (0–300)")).toBe("");
  });

  it("mengecilkan kata biasa tetapi mempertahankan singkatan", () => {
    expect(satuanRingkas("Juta Rupiah")).toBe("juta rupiah");
    expect(satuanRingkas("SBM per Rp Milyar")).toBe("SBM per Rp milyar");
    expect(satuanRingkas("kWh/kapita/tahun")).toBe("kWh/kapita/tahun");
    expect(satuanRingkas(null)).toBe("");
  });
});

describe("keteranganSatuan", () => {
  it("menuliskan satuan lengkap tanpa simbol ganda", () => {
    expect(keteranganSatuan("Persen (%)")).toBe("Satuan: Persen");
    expect(keteranganSatuan("Persen (%) y-on-y")).toBe(
      "Satuan: Persen, y-on-y",
    );
    expect(keteranganSatuan("Persen terhadap PDRB (%)")).toBe(
      "Satuan: Persen terhadap PDRB",
    );
    expect(keteranganSatuan("Persen RT (%)")).toBe(
      "Satuan: Persen rumah tangga",
    );
    expect(keteranganSatuan("Indeks (0–1)")).toBe("Satuan: Indeks (0–1)");
    expect(keteranganSatuan("Juta Rupiah")).toBe("Satuan: Juta Rupiah");
  });

  it("menandai satuan yang belum ditetapkan", () => {
    expect(keteranganSatuan("")).toBe("Satuan belum ditetapkan");
  });
});

describe("labelPerubahan", () => {
  it("selisih persen ditulis poin persen", () => {
    expect(labelPerubahan(-0.05, "Persen (%)")).toBe("0,05 poin persen");
  });

  it("indeks 0–100 ditulis poin, indeks lain tanpa akhiran", () => {
    expect(labelPerubahan(0.4, "Indeks (0–100)")).toBe("0,40 poin");
    expect(labelPerubahan(0.01, "Indeks (0–1)")).toBe("0,01");
    expect(labelPerubahan(3, "Juta Rupiah")).toBe("3,00 juta rupiah");
  });
});

describe("keterangan kartu dan perbandingan", () => {
  const tpt = {
    satuan: "Persen (%)",
    label_periode: "Agustus 2025",
    pembanding_label: "Agustus 2024",
  };

  it("menggabungkan satuan dan label periode", () => {
    expect(keteranganKartu(tpt)).toBe("Satuan: Persen · Agustus 2025");
    expect(keteranganKartu({ satuan: "Persen (%)", label_periode: null })).toBe(
      "Satuan: Persen",
    );
  });

  it('membuang akhiran "(rilis tidak tercatat)" pada tampilan makro', () => {
    expect(tanpaRilisTercatat("Tahun 2025 (rilis tidak tercatat)")).toBe(
      "Tahun 2025",
    );
    expect(tanpaRilisTercatat("Agustus 2025")).toBe("Agustus 2025");
    expect(tanpaRilisTercatat(null)).toBe("");
    expect(
      keteranganKartu({
        satuan: "Persen (%)",
        label_periode: "Tahun 2025 (rilis tidak tercatat)",
      }),
    ).toBe("Satuan: Persen · Tahun 2025");
  });

  it("menulis pembanding periode yang sama", () => {
    expect(teksPerbandingan({ ...tpt, perubahan: -0.05 })).toBe(
      "0,05 poin persen dibanding Agustus 2024",
    );
    expect(
      teksPerbandingan({
        ...tpt,
        pembanding_label: "Tahun 2024 (rilis tidak tercatat)",
        perubahan: -0.05,
      }),
    ).toBe("0,05 poin persen dibanding Tahun 2024");
  });

  it("menyatakan pembanding yang belum ada, bukan diam", () => {
    expect(teksPerbandingan({ ...tpt, perubahan: null })).toBe(
      "Pembanding Agustus 2024 belum tersedia",
    );
  });

  it("jatuh ke keterangan server bila tidak ada pembanding sama sekali", () => {
    expect(
      teksPerbandingan({
        perubahan: null,
        pembanding_label: null,
        keterangan: "Menggunakan nilai terdekat tahun 2023",
      }),
    ).toBe("Menggunakan nilai terdekat tahun 2023");
    expect(teksPerbandingan({ perubahan: null })).toBe(
      "Perbandingan belum tersedia",
    );
  });
});

describe("judul indikator", () => {
  it("membuang ekor periode dan ekor satuan dari judul kartu", () => {
    expect(
      stripUnit(
        "Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka (Semester 1;Semester 2)",
      ),
    ).toBe("Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka");
    expect(stripUnit("PDRB per Kapita (Rp Juta)")).toBe("PDRB per Kapita");
    expect(stripUnit("Indeks Kerukunan (IKUB)")).toBe(
      "Indeks Kerukunan (IKUB)",
    );
  });

  it("judul detail memuat satuan lengkap termasuk indeks", () => {
    expect(
      indicatorTitle("Indeks Pembangunan Kebudayaan", "Indeks (0–100)"),
    ).toBe("Indeks Pembangunan Kebudayaan (Indeks 0–100)");
    expect(indicatorTitle("Tingkat inflasi", "Persen (%) y-on-y")).toBe(
      "Tingkat inflasi (%)",
    );
    expect(indicatorTitle("PDRB per Kapita (Rp Juta)", "Juta Rupiah")).toBe(
      "PDRB per Kapita (Rp Juta)",
    );
  });
});

describe("penanda nilai kosong", () => {
  it("membedakan angka dari ketiadaan angka", () => {
    expect(hasNumber(0)).toBe(true);
    expect(hasNumber(null)).toBe(false);
    expect(hasNumber(undefined)).toBe(false);
  });

  it("menurunkan ukuran hanya saat nilai kosong", () => {
    expect(valueTone(3.2)).toBe("");
    expect(valueTone(null)).toBe(" is-empty");
  });
});

describe("growthTone", () => {
  it("mewarnai arah angka, bukan baik-buruknya", () => {
    expect(growthTone(2)).toBe("growth-up");
    expect(growthTone(-2)).toBe("growth-down");
    expect(growthTone(0)).toBe("growth-flat");
    expect(growthTone(null)).toBe("growth-flat");
  });
});

describe("softNumber", () => {
  it("mempertahankan satu desimal", () => {
    expect(softNumber(3.85)).toBe("3,9");
    expect(softNumber(12)).toBe("12");
  });
});

describe("dateText", () => {
  it("memberi tanda pisah ketika tanggal tidak ada", () => {
    expect(dateText(null)).toBe("—");
    expect(dateText("")).toBe("—");
  });

  it("membaca stempel waktu tanpa zona sebagai UTC", () => {
    expect(dateText("2026-08-19 03:00:00")).toContain("2026");
  });

  it("mengembalikan apa adanya bila bukan tanggal", () => {
    expect(dateText("bukan tanggal")).toBe("bukan tanggal");
  });
});

describe("enumeratedParts", () => {
  it("memecah daftar bernomor yang ditulis memanjang", () => {
    const hasil = enumeratedParts(
      "1. Penurunan Emisi Gas Rumah Kaca (GRK): Laporan AKSARA, Kementerian PPN/Bappenas; " +
        "2. Produk Domestik Regional Bruto (Harga Konstan 2010): BPS.",
    );
    expect(hasil.items).toHaveLength(2);
    expect(hasil.items[0].label).toBe("1");
    expect(hasil.items[1].text).toContain("Produk Domestik Regional Bruto");
    expect(hasil.lead).toBe("");
  });

  it("menyimpan kalimat pembuka sebelum penanda pertama", () => {
    const hasil = enumeratedParts(
      "Klasifikasi menurut Keputusan Menteri Kesehatan RI Nomor 1995/MENKES/SK/XII/2010. " +
        "a. Sangat pendek: Zscore < -3,0 b. Pendek: Zscore >= -3,0",
    );
    expect(hasil.items.map((x) => x.label)).toEqual(["a", "b"]);
    expect(hasil.lead).toContain("1995/MENKES");
  });

  it("mengikuti rantai sampai butir terakhir", () => {
    const hasil = enumeratedParts(
      "Prevalensi tinggi menggambarkan beberapa masalah, termasuk: " +
        "1. Kekurangan gizi kronis. 2. Akses pelayanan kesehatan terbatas. " +
        "3. Kemiskinan rumah tangga. 4. Pendidikan orang tua. 5. Faktor lingkungan.",
    );
    expect(hasil.items.map((x) => x.label)).toEqual(["1", "2", "3", "4", "5"]);
    expect(hasil.items[4].text).toBe("Faktor lingkungan.");
  });

  it("membiarkan kalimat biasa apa adanya", () => {
    expect(enumeratedParts("Badan Pusat Statistik")).toBeNull();
    expect(
      enumeratedParts("Laporan tahun 2010. Data diolah kembali."),
    ).toBeNull();
    expect(enumeratedParts("")).toBeNull();
    expect(enumeratedParts(null)).toBeNull();
  });
});
