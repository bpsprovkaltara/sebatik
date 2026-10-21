/* @vitest-environment jsdom */
/* Berkas ini perlu DOM, sama seperti tes Reveal; lingkungan jsdom dinyatakan
   per berkas agar `vitest run` tidak memuat jsdom untuk tes logika murni.

   Yang diuji adalah kontrak publik Combobox sesuai tiket 03, bukan detail
   implementasi: jalur pendek harus memakai Radix Select (nilai form dibawa
   select native Radix, tanpa input tersembunyi kedua), jalur panjang memakai
   Popover + Command dengan satu input tersembunyi bernama, nilai selalu
   kembali sebagai string (angka 0 valid), ranking hasil cari diawali kata
   kunci lebih dulu, navigasi panah/Home/End, Escape mengembalikan fokus ke
   pemicu, dan disabled memblokir pembukaan. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Combobox } from "./combobox";
/* Polyfill jsdom dan helper tekan dua-makrotugas untuk Radix ada di sana,
   dipakai bersama tes komponen Radix lain. */
import { tekan } from "../../test-utils/radix";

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

/* Input cmdk dikendalikan React lewat value/onValueChange; menulis
   `.value` langsung tidak memicu onChange, maka dipakai setter native. */
const ketik = async (input, teks) => {
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set;
    set.call(input, teks);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

/* Pemicu jalur Select (Radix) memakai role=combobox tanpa aria-haspopup;
   pemicu jalur Command diberi aria-haspopup="listbox" — beda atribut inilah
   yang membedakan kedua jalur pada DOM publik. */
const pemicuSelect = () =>
  container.querySelector("button:not([aria-haspopup])");
const pemicuCommand = () =>
  container.querySelector('button[aria-haspopup="listbox"]');
const inputCommand = () => document.querySelector("[cmdk-input-wrapper] input");
const itemCommand = () => [...document.querySelectorAll("[cmdk-item]")];
const itemSelect = () => [...document.querySelectorAll('[role="option"]')];
const nilaiForm = (nama) =>
  new FormData(container.querySelector("form")).get(nama);

const OPSI_WILAYAH = [
  { value: "65", label: "Kalimantan Utara" },
  { value: "6501", label: "Bulungan" },
  { value: "6502", label: "Malinau" },
];
const OPSI_NILAI = [
  { value: 0, label: "Nol" },
  { value: 1, label: "Satu" },
];
const OPSI_PANJANG = [
  { value: "1", label: "PDRB per Kapita", code: "A01" },
  { value: "2", label: "Indeks PDRB", code: "A02" },
  { value: "3", label: "Tingkat Kemiskinan", code: "A03" },
  { value: "4", label: "IPM", code: "A04" },
  { value: "5", label: "Pengangguran", code: "A05" },
  { value: "6", label: "Inflasi", code: "A06" },
  { value: "7", label: "APBD", code: "A07" },
  { value: "8", label: "Ekspor Nonmigas", code: "A08" },
];

describe("Combobox", () => {
  it("daftar pendek memakai Radix Select dan pilihan menulis nilai form", async () => {
    render(
      <form>
        <Combobox name="wilayah" options={OPSI_WILAYAH} ariaLabel="Wilayah" />
      </form>,
    );
    const pemicu = pemicuSelect();
    expect(pemicu).toBeTruthy();
    expect(pemicu.textContent).toContain("Pilih...");
    await tekan(pemicu, "Enter");
    expect(itemSelect().map((x) => x.textContent)).toEqual([
      "Kalimantan Utara",
      "Bulungan",
      "Malinau",
    ]);
    await act(async () => itemSelect()[1].click());
    expect(pemicu.textContent).toContain("Bulungan");
    expect(nilaiForm("wilayah")).toBe("6501");
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");
  });
  it("daftar pendek dapat memilih kembali nilai kosong tanpa mengirim penanda internal", async () => {
    const onChange = vi.fn();
    render(
      <form>
        <Combobox
          name="periodisitas"
          defaultValue="TAHUNAN"
          options={[
            { value: "", label: "Belum ditetapkan" },
            { value: "TAHUNAN", label: "Tahunan" },
          ]}
          onChange={onChange}
          ariaLabel="Periodisitas"
        />
      </form>,
    );
    const pemicu = pemicuSelect();
    await tekan(pemicu, "Enter");
    expect(itemSelect().map((x) => x.textContent)).toEqual([
      "Belum ditetapkan",
      "Tahunan",
    ]);
    await act(async () => itemSelect()[0].click());
    expect(onChange).toHaveBeenCalledWith("");
    expect(nilaiForm("periodisitas")).toBe("");
    expect(pemicu.textContent).toContain("Belum ditetapkan");
    expect(
      container.querySelectorAll('input[name="periodisitas"]'),
    ).toHaveLength(1);
  });
  it("daftar pendek yang dinonaktifkan tidak mengirim nilai tersembunyi", () => {
    render(
      <form>
        <Combobox
          name="periodisitas"
          defaultValue="TAHUNAN"
          options={[
            { value: "", label: "Belum ditetapkan" },
            { value: "TAHUNAN", label: "Tahunan" },
          ]}
          ariaLabel="Periodisitas"
          disabled
        />
      </form>,
    );
    expect(pemicuSelect().disabled).toBe(true);
    expect(nilaiForm("periodisitas")).toBeNull();
  });
  it("terkendali: tampilan mengikuti prop, onChange menerima string", async () => {
    const onChange = vi.fn();
    render(
      <Combobox
        value="6501"
        options={OPSI_WILAYAH}
        onChange={onChange}
        ariaLabel="Wilayah"
      />,
    );
    const pemicu = pemicuSelect();
    expect(pemicu.textContent).toContain("Bulungan");
    await tekan(pemicu, "Enter");
    await act(async () => itemSelect()[0].click());
    expect(onChange).toHaveBeenCalledWith("65");
    /* Nilai tidak berubah karena pemiliknya tetap `value`: pilihan baru hanya
       dilaporkan, tidak langsung dipasang. */
    expect(pemicu.textContent).toContain("Bulungan");
  });

  it("angka 0 adalah nilai valid, bukan kosong", async () => {
    const onChange = vi.fn();
    render(
      <form>
        <Combobox
          name="nilai"
          options={OPSI_NILAI}
          defaultValue={0}
          onChange={onChange}
          ariaLabel="Nilai"
        />
      </form>,
    );
    const pemicu = pemicuSelect();
    expect(pemicu.textContent).toContain("Nol");
    expect(nilaiForm("nilai")).toBe("0");
    await tekan(pemicu, "Enter");
    await act(async () => itemSelect()[1].click());
    expect(onChange).toHaveBeenCalledWith("1");
    await tekan(pemicu, "Enter");
    await act(async () => itemSelect()[0].click());
    expect(onChange).toHaveBeenLastCalledWith("0");
    expect(nilaiForm("nilai")).toBe("0");
  });

  it("ambang delapan opsi: 7 memakai Select, 8 memakai Command", () => {
    render(
      <Combobox options={OPSI_PANJANG.slice(0, 7)} ariaLabel="Indikator" />,
    );
    expect(pemicuSelect()).toBeTruthy();
    expect(pemicuCommand()).toBeNull();
    act(() =>
      root.render(<Combobox options={OPSI_PANJANG} ariaLabel="Indikator" />),
    );
    expect(pemicuCommand()).toBeTruthy();
    expect(pemicuSelect()).toBeNull();
  });

  it("searchable menimpa ambang pada kedua arah", () => {
    render(<Combobox options={OPSI_WILAYAH} searchable ariaLabel="Wilayah" />);
    expect(pemicuCommand()).toBeTruthy();
    act(() =>
      root.render(
        <Combobox
          options={OPSI_PANJANG}
          searchable={false}
          ariaLabel="Indikator"
        />,
      ),
    );
    expect(pemicuSelect()).toBeTruthy();
  });

  it("jalur Command: satu input tersembunyi bernama dan nilainya ikut terpilih", async () => {
    render(
      <form>
        <Combobox
          name="indikator"
          options={OPSI_PANJANG}
          defaultValue="3"
          ariaLabel="Indikator"
        />
      </form>,
    );
    const pemicu = pemicuCommand();
    expect(pemicu.textContent).toContain("Tingkat Kemiskinan");
    expect(nilaiForm("indikator")).toBe("3");
    await act(async () => pemicu.click());
    expect(inputCommand()).toBeTruthy();
    expect(container.querySelectorAll('input[name="indikator"]')).toHaveLength(
      1,
    );
    /* Saring sebelum memilih supaya membuka ulang setelahnya terbukti
       menampilkan daftar penuh lagi, bukan saringan lama. */
    await ketik(inputCommand(), "ipm");
    expect(itemCommand()).toHaveLength(1);
    const item = itemCommand()[0];
    await act(async () => item.click());
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");
    expect(pemicu.textContent).toContain("IPM");
    expect(nilaiForm("indikator")).toBe("4");
    await act(async () => pemicu.click());
    expect(inputCommand().value).toBe("");
    expect(itemCommand()).toHaveLength(OPSI_PANJANG.length);
  });
  it("jalur Command mengembalikan string dan menerima angka 0", async () => {
    const onChange = vi.fn();
    render(
      <form>
        <Combobox
          name="nilai"
          options={OPSI_NILAI}
          searchable
          onChange={onChange}
          ariaLabel="Nilai"
        />
      </form>,
    );
    const pemicu = pemicuCommand();
    await act(async () => pemicu.click());
    await act(async () => itemCommand()[0].click());
    expect(onChange).toHaveBeenCalledWith("0");
    expect(nilaiForm("nilai")).toBe("0");
    expect(pemicu.textContent).toContain("Nol");
  });

  it("hasil cari: yang diawali kata kunci naik ke atas, kecocokan di tengah tetap ada", async () => {
    render(
      <Combobox options={OPSI_PANJANG} searchable ariaLabel="Indikator" />,
    );
    const pemicu = pemicuCommand();
    await act(async () => pemicu.click());
    await ketik(inputCommand(), "pdrb");
    const label = itemCommand().map((x) => x.textContent);
    expect(label).toHaveLength(2);
    expect(label[0]).toContain("PDRB per Kapita");
    expect(label[1]).toContain("Indeks PDRB");
  });

  it("pencarian juga mencocokkan kode opsi", async () => {
    render(
      <Combobox options={OPSI_PANJANG} searchable ariaLabel="Indikator" />,
    );
    await act(async () => pemicuCommand().click());
    await ketik(inputCommand(), "a08");
    const label = itemCommand().map((x) => x.textContent);
    expect(label).toHaveLength(1);
    expect(label[0]).toContain("Ekspor Nonmigas");
  });

  it("kata kunci tanpa kecocokan menampilkan teks kosong", async () => {
    render(
      <Combobox options={OPSI_PANJANG} searchable ariaLabel="Indikator" />,
    );
    await act(async () => pemicuCommand().click());
    await ketik(inputCommand(), "zzz");
    expect(itemCommand()).toHaveLength(0);
    expect(document.body.textContent).toContain("Tidak ada yang cocok");
  });

  it("jalur Command: panah/Home/End menggerakkan pilihan dan Enter memilih", async () => {
    const onChange = vi.fn();
    render(
      <Combobox
        options={OPSI_PANJANG}
        searchable
        onChange={onChange}
        ariaLabel="Indikator"
      />,
    );
    const pemicu = pemicuCommand();
    await act(async () => pemicu.click());
    const terpilih = () =>
      document.querySelector('[cmdk-item][aria-selected="true"]');
    await tekan(inputCommand(), "End");
    expect(terpilih().textContent).toContain("Ekspor Nonmigas");
    await tekan(inputCommand(), "Home");
    expect(terpilih().textContent).toContain("PDRB per Kapita");
    await tekan(inputCommand(), "ArrowDown");
    expect(terpilih().textContent).toContain("Indeks PDRB");
    await tekan(inputCommand(), "ArrowUp");
    expect(terpilih().textContent).toContain("PDRB per Kapita");
    await tekan(inputCommand(), "Enter");
    expect(onChange).toHaveBeenCalledWith("1");
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");
  });

  it("jalur Select: panah/Home/End memindahkan fokus dan Enter memilih", async () => {
    render(
      <form>
        <Combobox name="wilayah" options={OPSI_WILAYAH} ariaLabel="Wilayah" />
      </form>,
    );
    const pemicu = pemicuSelect();
    pemicu.focus();
    await tekan(pemicu, "Enter");
    expect(document.activeElement.textContent).toContain("Kalimantan Utara");
    await tekan(document.activeElement, "ArrowDown");
    expect(document.activeElement.textContent).toContain("Bulungan");
    await tekan(document.activeElement, "End");
    expect(document.activeElement.textContent).toContain("Malinau");
    await tekan(document.activeElement, "Home");
    expect(document.activeElement.textContent).toContain("Kalimantan Utara");
    await tekan(document.activeElement, "Enter");
    expect(nilaiForm("wilayah")).toBe("65");
    expect(pemicu.textContent).toContain("Kalimantan Utara");
  });

  it("Escape menutup menu Command dan mengembalikan fokus ke pemicu", async () => {
    render(
      <Combobox options={OPSI_PANJANG} searchable ariaLabel="Indikator" />,
    );
    const pemicu = pemicuCommand();
    pemicu.focus();
    await act(async () => pemicu.click());
    expect(pemicu.getAttribute("aria-expanded")).toBe("true");
    await tekan(inputCommand(), "Escape");
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(pemicu);
  });

  it("Escape menutup menu Select dan mengembalikan fokus ke pemicu", async () => {
    render(<Combobox options={OPSI_WILAYAH} ariaLabel="Wilayah" />);
    const pemicu = pemicuSelect();
    pemicu.focus();
    await tekan(pemicu, "Enter");
    const konten = document.querySelector('[role="listbox"]');
    expect(konten).toBeTruthy();
    await tekan(konten, "Escape");
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(pemicu);
  });

  it("disabled memblokir pembukaan menu pada kedua jalur", async () => {
    render(<Combobox options={OPSI_WILAYAH} disabled ariaLabel="Wilayah" />);
    const pemicu = pemicuSelect();
    expect(pemicu.disabled).toBe(true);
    await tekan(pemicu, "Enter");
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    act(() =>
      root.render(
        <Combobox
          options={OPSI_PANJANG}
          searchable
          disabled
          ariaLabel="Indikator"
        />,
      ),
    );
    const pemicuCari = pemicuCommand();
    expect(pemicuCari.disabled).toBe(true);
    await act(async () => pemicuCari.click());
    expect(inputCommand()).toBeNull();
  });
});
