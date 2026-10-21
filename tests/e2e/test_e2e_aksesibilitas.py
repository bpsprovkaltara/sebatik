"""Pemeriksaan keyboard dan reflow portal pada viewport efektif zoom 200%."""

from __future__ import annotations

import pytest
from playwright.sync_api import expect
from skenario.aktor import harus
from skenario.benih import SANDI

from .langkah import masuk_ui

pytestmark = pytest.mark.e2e


def _tanpa_luapan(halaman) -> None:
    assert halaman.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")


def _kontras_teks(locator) -> float:
    """Bandingkan warna teks dengan latar solid terdekat pada elemen nyata."""
    return locator.evaluate(
        """(element) => {
          const rgba = (value) => {
            const values = value.match(/[\\d.]+/g)?.map(Number) || [];
            return values.length >= 3 ? values : [0, 0, 0, 0];
          };
          const luminance = (channels) => channels.slice(0, 3).map((channel) => {
            const unit = channel / 255;
            return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
          }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
          const foreground = rgba(getComputedStyle(element).color);
          let background = [255, 255, 255];
          for (let node = element; node; node = node.parentElement) {
            const candidate = rgba(getComputedStyle(node).backgroundColor);
            if (candidate[3] === undefined || candidate[3] >= 0.99) {
              background = candidate;
              break;
            }
          }
          const a = luminance(foreground);
          const b = luminance(background);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        }"""
    )


def test_keyboard_navigasi_combobox_dan_tabel_pada_reflow_200_persen(halaman):
    # 1440 CSS px pada zoom 200% menyisakan viewport efektif 720 CSS px.
    halaman.set_viewport_size({"width": 720, "height": 500})
    halaman.goto("/#/capaian")
    expect(halaman.get_by_role("heading", name="Evaluasi Capaian", level=1)).to_be_visible()
    nav = halaman.get_by_role("navigation", name="Mode evaluasi")
    expect(nav.locator('[aria-current="page"]')).to_have_count(1)
    _tanpa_luapan(halaman)

    wilayah = halaman.get_by_label("Wilayah")
    wilayah.focus()
    halaman.keyboard.press("Enter")
    expect(halaman.get_by_role("option", name="Bulungan")).to_be_visible()
    halaman.keyboard.press("Escape")
    expect(halaman.get_by_role("option", name="Bulungan")).to_have_count(0)
    assert wilayah.evaluate("node => node === document.activeElement")

    pembuka = halaman.get_by_role("button", name="Lihat tabel data").first
    pembuka.focus()
    halaman.keyboard.press("Enter")
    tabel = halaman.locator(".viz-panel-table table").first
    expect(tabel).to_be_visible()
    expect(tabel.get_by_role("row").first).to_be_visible()
    _tanpa_luapan(halaman)
    assert _kontras_teks(wilayah) >= 4.5
    assert _kontras_teks(tabel.locator("th").first) >= 4.5


def test_keyboard_dialog_dan_ruang_kerja_pada_reflow_200_persen(halaman, server):
    usulan_id = harus(server.dunia.aktor("operator.6501").kirim_usulan(), 200).json()["id"]
    halaman.set_viewport_size({"width": 720, "height": 500})
    masuk_ui(halaman, "verifikator.65", SANDI)
    nav = halaman.locator(".operator-menu")
    expect(nav).to_be_visible()
    expect(nav.locator('[aria-current="page"]')).to_have_count(1)
    _tanpa_luapan(halaman)

    pemicu = halaman.locator(f'[data-uji="usulan-{usulan_id}"] [data-uji="tinjau-usulan"]')
    pemicu.focus()
    halaman.keyboard.press("Enter")
    dialog = halaman.get_by_role("dialog", name=f"Tinjau usulan #{usulan_id}")
    expect(dialog).to_be_visible()
    assert dialog.evaluate("node => node.contains(document.activeElement)")
    assert _kontras_teks(dialog.get_by_role("heading").first) >= 4.5
    _tanpa_luapan(halaman)
    halaman.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    expect(pemicu).to_be_focused()
