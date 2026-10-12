import { act } from "react";

/* jsdom tidak menyediakan scrollIntoView, padahal SmartSelect memakainya
   untuk menjaga opsi yang disorot tetap terlihat saat menu dibuka. */
if (!Element.prototype.scrollIntoView)
  Element.prototype.scrollIntoView = () => {};

/* SmartSelect bukan <select> bawaan: kontrolnya tombol dan menunya di-portal
   ke document.body, jadi tes harus membukanya dulu lalu menekan opsinya.
   `index` dipakai untuk nama yang muncul berulang (mis. bulan rilis). */
function akarKontrol(wadah, name, index) {
  const akar = [...wadah.querySelectorAll(".smart-select")].filter((el) =>
    el.querySelector(`input[name="${name}"]`),
  );
  if (!akar[index])
    throw new Error(`SmartSelect "${name}" #${index} tidak ditemukan`);
  return akar[index];
}

export function bukaSmartSelect(wadah, name, index = 0) {
  const akar = akarKontrol(wadah, name, index);
  act(() => akar.querySelector(".smart-select-control").click());
  return akar;
}

export function pilihOpsi(wadah, name, label, index = 0) {
  bukaSmartSelect(wadah, name, index);
  const opsi = [
    ...document.querySelectorAll('.smart-select-popup [role="option"]'),
  ].find((b) => b.textContent.includes(label));
  if (!opsi)
    throw new Error(`Opsi "${label}" tidak ada pada SmartSelect "${name}"`);
  act(() => opsi.click());
}
