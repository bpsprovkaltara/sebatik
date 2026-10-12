import { act } from "react";

/* Utilitas tes untuk komponen Radix (Select, Popover, Dialog, Sheet) di jsdom.

   Mengimpor berkas ini sekaligus memasang polyfill yang Radix butuh dan jsdom
   tidak sediakan — preseden yang sama dengan smartSelect.js. */

if (!Element.prototype.scrollIntoView)
  Element.prototype.scrollIntoView = () => {};

if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

export const tick = () => new Promise((selesai) => setTimeout(selesai, 0));

/* Radix menunda dua hal ke makrotugas setTimeout(0): navigasi fokus Select
   (handler keydown konten) dan pemulihan fokus FocusScope saat popover/dialog
   tertutup. Satu putaran tick menunggu React mem-flush; putaran kedua
   menunggu timeout Radix itu sendiri. Tanpa dua putaran, asersi fokus
   berjalan sebelum pemulihan dan tes menjadi intermiten tergantung sisa
   pekerjaan scheduler dari tes sebelumnya. */
export async function tekan(el, key) {
  await act(async () => {
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
    await tick();
    await tick();
  });
}
