import { SmartSelect } from "../ui/SmartSelect";

/* Pilihan periode usulan mengikuti indikator terpilih (spec 2026-09-11 §7.4).
   Labelnya datang dari server — "Maret", "Semester 1", "Triwulan I" — sehingga
   aturan satu-bentuk tidak ditulis ulang di sini. Tanpa pilihan berarti nilai
   tahunan atau target: select disembunyikan dan `periode` dikirim kosong.
   Karena SmartSelect tidak ikut validasi bawaan browser, kelengkapan periode
   diperiksa pemanggil saat submit (`lib/usulan.js`). */
export function PilihanPeriode({ pilihan, value, onChange }) {
  if (!pilihan.length) return <input type="hidden" name="periode" value="" />;
  return (
    <SmartSelect
      name="periode"
      value={value}
      onChange={onChange}
      options={pilihan.map((item) => ({
        value: String(item.periode),
        label: item.label,
      }))}
      ariaLabel="Periode rilis"
      placeholder="Pilih periode rilis"
    />
  );
}
