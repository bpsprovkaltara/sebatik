/* ============================================================================
   SEBATIK — Status gulir halaman
   ----------------------------------------------------------------------------
   Helper non-generic: dipindah dari ui.jsx agar barrel itu tinggal primitif
   generik yang menunggu cutover shadcn. Isi dan perilaku tidak berubah.
   ========================================================================== */

import { useEffect, useState } from "react";

/* --- Progress bar baca halaman -------------------------------------------- */

export function ScrollProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const update = () => {
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      setProgress(
        scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0,
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <span
      className="scroll-progress"
      style={{ transform: `scaleX(${progress})` }}
      aria-hidden="true"
    />
  );
}

/* --- Deteksi halaman tergulir (untuk topbar yang menyusut) ----------------- */

export function useScrolled(threshold = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return scrolled;
}
