/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";

// Rel korsel memakai timer putar-otomatis; yang diuji di sini isi kartunya.
vi.mock("./CardRail", () => ({
  CardRail: ({ children }) => <div>{children}</div>,
}));

import { MacroCards } from "./MacroCards";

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

const tpt = {
  id_indikator: "IUP-028",
  kode_indikator: "28",
  nama_indikator:
    "Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka (Semester 1;Semester 2)",
  satuan: "Persen (%)",
  tahun: 2025,
  nilai: 3.85,
  nilai_teks: null,
  target: 3.69,
  target_teks: null,
  perubahan: -0.05,
  arah_perubahan: "TURUN",
  label_periode: "Agustus 2025",
  pembanding_label: "Agustus 2024",
  keterangan: null,
};

describe("MacroCards", () => {
  it("menampilkan angka bersatuan, keterangan satuan-periode, dan pembanding", () => {
    render(<MacroCards items={[tpt]} loading={false} />);
    expect(wadah.textContent).toContain("3,85%");
    expect(wadah.textContent).toContain("Satuan: Persen · Agustus 2025");
    expect(wadah.textContent).toContain(
      "0,05 poin persen dibanding Agustus 2024",
    );
    expect(wadah.textContent).not.toContain("Semester 1;Semester 2");
  });

  it("menyatakan pembanding yang belum tersedia", () => {
    render(
      <MacroCards
        items={[{ ...tpt, perubahan: null, arah_perubahan: "TIDAK_ADA_DATA" }]}
        loading={false}
      />,
    );
    expect(wadah.textContent).toContain(
      "Pembanding Agustus 2024 belum tersedia",
    );
  });

  it('tidak menampilkan "(rilis tidak tercatat)" pada label periode maupun pembanding', () => {
    render(
      <MacroCards
        items={[
          {
            ...tpt,
            label_periode: "Tahun 2025 (rilis tidak tercatat)",
            pembanding_label: "Tahun 2024 (rilis tidak tercatat)",
          },
        ]}
        loading={false}
      />,
    );
    expect(wadah.textContent).toContain("Satuan: Persen · Tahun 2025");
    expect(wadah.textContent).toContain(
      "0,05 poin persen dibanding Tahun 2024",
    );
    expect(wadah.textContent).not.toContain("rilis tidak tercatat");
  });
});
