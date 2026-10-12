/* ============================================================================
   SEBATIK — Teks panjang dari basis data
   ----------------------------------------------------------------------------
   Helper non-generic: dipindah dari ui.jsx agar barrel itu tinggal primitif
   generik yang menunggu cutover shadcn. Isi dan perilaku tidak berubah.
   ========================================================================== */

import { enumeratedParts } from "../../lib/format";

/* Sebagian kolom metadata menyimpan daftar bernomor sebagai satu paragraf.
   Di layar, daftar semacam itu perlu berdiri sebagai daftar — kalau tidak,
   penomorannya tenggelam dan pembaca harus memburu angkanya sendiri. Bila
   teksnya memang kalimat biasa, ia ditampilkan apa adanya. */
export function ProseText({
  text,
  fallback = "Belum tersedia",
  className = "",
}) {
  const value = (text || "").toString().trim();
  if (!value)
    return (
      <p className={`prose-text is-empty ${className}`.trim()}>{fallback}</p>
    );

  const parsed = enumeratedParts(value);
  if (!parsed)
    return <p className={`prose-text ${className}`.trim()}>{value}</p>;

  return (
    <div className={`prose-text ${className}`.trim()}>
      {parsed.lead && <p>{parsed.lead}</p>}
      <ol className="prose-list">
        {parsed.items.map((item) => (
          <li key={item.label}>
            <b>{item.label}.</b>
            <span>{item.text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
