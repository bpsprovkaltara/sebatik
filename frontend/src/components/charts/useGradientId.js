/* ============================================================================
   SEBATIK — Id gradasi unik untuk Recharts
   ----------------------------------------------------------------------------
   Setiap grafik memerlukan id gradasi berbeda agar tidak saling bertabrakan.
   ========================================================================== */

import { useMemo } from "react";

/* Recharts perlu id unik per gradasi; hook ini menjaganya stabil antar render. */

let gradientSeq = 0;
export function useGradientId(prefix = "grad") {
  return useMemo(() => `${prefix}-${++gradientSeq}`, [prefix]);
}
