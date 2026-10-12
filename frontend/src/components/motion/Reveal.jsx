/* ============================================================================
   SEBATIK — Gerak masuk viewport dan angka yang dihitung naik
   ----------------------------------------------------------------------------
   Helper non-generic: dipindah dari ui.jsx agar barrel itu tinggal primitif
   generik yang menunggu cutover shadcn. Isi dan perilaku tidak berubah.
   ========================================================================== */

import { useEffect, useRef, useState } from "react";

const reduceMotion = () =>
  typeof matchMedia !== "undefined" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/* --- Reveal saat masuk viewport ------------------------------------------ */
/* Konten muncul saat benar-benar dilihat, bukan sekaligus ketika halaman
   dimuat. Ini menurunkan beban kognitif pada halaman yang panjang. */

/* Ambang bawaan sengaja longgar: sebagian besar blok kecil sebaiknya sudah
   tampil begitu tepinya tersentuh layar. Blok besar — bagian utuh sebuah
   halaman — memakai ambang `SECTION_REVEAL` di bawah, yang menunggu sampai
   bagian itu benar-benar dimasuki, bukan sekadar mengintip di tepi bawah. */
const REVEAL_DEFAULT = { rootMargin: "0px 0px -8% 0px", threshold: 0.06 };
export const SECTION_REVEAL = { rootMargin: "0px 0px -22% 0px", threshold: 0 };

export function useReveal(options) {
  const ref = useRef(null);
  /* Opsi dibekukan pada pemasangan pertama: ia selalu berupa konstanta modul
     atau literal tetap, dan memasang ulang pengamat tiap render hanya akan
     mengulang animasi yang sudah selesai. */
  const optionsRef = useRef(options);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduceMotion() || typeof IntersectionObserver === "undefined") {
      node.classList.add("is-in");
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { ...REVEAL_DEFAULT, ...optionsRef.current },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return ref;
}

export function Reveal({
  as: Tag = "div",
  delay = 0,
  className = "",
  style,
  observe,
  children,
  ...rest
}) {
  const ref = useReveal(observe);
  return (
    <Tag
      ref={ref}
      className={`reveal ${className}`.trim()}
      style={{ "--reveal-delay": `${delay}ms`, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/* --- Angka yang dihitung naik -------------------------------------------- */
/* Hanya untuk angka sorotan. Tabel dan sumbu tetap statis supaya bisa dibaca
   dan disalin tanpa menunggu animasi selesai. */

export function CountUp({ value, duration = 900, decimals = 0, format }) {
  const numeric =
    typeof value === "number" && Number.isFinite(value) ? value : null;
  const [shown, setShown] = useState(
    numeric === null ? null : reduceMotion() ? numeric : 0,
  );
  const ref = useRef(null);

  useEffect(() => {
    if (numeric === null) return;
    if (reduceMotion()) {
      setShown(numeric);
      return;
    }
    let frame = 0;
    let started = false;
    const run = () => {
      const start = performance.now();
      const step = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setShown(numeric * eased);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      run();
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !started) {
          started = true;
          run();
          observer.unobserve(entry.target);
        }
      });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [numeric, duration]);

  if (numeric === null) return <span ref={ref}>{value}</span>;
  const rendered = format
    ? format(shown)
    : shown.toLocaleString("id-ID", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
  return <span ref={ref}>{rendered}</span>;
}
