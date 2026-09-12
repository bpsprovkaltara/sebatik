/* Pilihan periode usulan mengikuti indikator terpilih (spec 2026-09-11 §7.4).
   Labelnya datang dari server — "Maret", "Semester 1", "Triwulan I" — sehingga
   aturan satu-bentuk tidak ditulis ulang di sini. Tanpa pilihan berarti nilai
   tahunan atau target: select disembunyikan dan `periode` dikirim kosong. */
export function PilihanPeriode({pilihan, value, onChange}) {
  if (!pilihan.length) return <input type="hidden" name="periode" value="" />
  return (
    <select name="periode" value={value} onChange={event => onChange(event.target.value)} required aria-label="Periode rilis">
      <option value="" disabled>Pilih periode rilis</option>
      {pilihan.map(item => <option key={item.periode} value={String(item.periode)}>{item.label}</option>)}
    </select>
  )
}
