/* ============================================================================
   SEBATIK — Id gradasi unik untuk Recharts
   ----------------------------------------------------------------------------
   Helper non-generic: dipindah dari ui.jsx agar barrel itu tinggal primitif
   generik yang menunggu cutover shadcn. Isi dan perilaku tidak berubah.
   ========================================================================== */

import { useMemo } from "react";

/* Recharts perlu id unik per gradasi; hook ini menjaganya stabil antar render. */

let gradientSeq = 0;
export function useGradientId(prefix = "grad") {
  return useMemo(() => `${prefix}-${++gradientSeq}`, [prefix]);
}
