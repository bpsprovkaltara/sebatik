"""Tata letak dan kontras portal di semua rute dan ruang kerja, Chromium headless.

Kontras pita judul (latar gradien) dan kaki halaman diperiksa sendiri karena
axe menandai teks di atas gradien sebagai `incomplete`, bukan pelanggaran.
Perbandingan screenshot dihapus: acuannya hanya ada di `tmp/` lokal (gitignored)
dan bergantung font mesin, sehingga tidak pernah bisa berjalan di CI.
"""

from __future__ import annotations

import pytest
from playwright.sync_api import expect
from skenario.benih import SANDI

from .langkah import masuk_ui

pytestmark = pytest.mark.e2e

UKURAN = ((1440, 1000), (390, 844))
RUTE = (
    ("beranda", "/", "Data Indikator Pembangunan"),
    ("indikator", "/indikator", "Jelajah Indikator"),
    ("capaian", "/capaian", "Evaluasi Capaian"),
    ("insight", "/insight", "Insight Wilayah"),
    ("validitas", "/validitas", "Mutu Data"),
    ("analitik", "/analitik", "Analitik Lanjutan"),
    ("detail", "/detail/ISV-001", "PDRB per Kapita"),
    ("detail-tidak-ada", "/detail/tidak-sah", "Detail Indikator"),
    ("masuk", "/masuk", "Masuk ke SEBATIK"),
)


def _kontras_pita_dan_kaki(halaman) -> list[dict[str, str | float]]:
    return halaman.evaluate(
        """() => {
          const pita = document.querySelector('.page-band');
          const rgb = (value) => {
            if (value.startsWith('#')) return [0, 2, 4].map((i) => parseInt(value.slice(i + 1, i + 3), 16));
            return value.match(/[\\d.]+/g).slice(0, 3).map(Number);
          };
          const cahaya = (rgb) => rgb.map((v) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          }).reduce((jumlah, v, i) => jumlah + v * [0.2126, 0.7152, 0.0722][i], 0);
          const rasio = (teks, latar) => {
            const a = cahaya(rgb(teks)), b = cahaya(rgb(latar));
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          };
          const hasil = [];
          const periksa = (wadah, latar, area) => {
            const walker = document.createTreeWalker(wadah, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const node = walker.currentNode;
              if (!node.textContent.trim()) continue;
              const warna = getComputedStyle(node.parentElement).color;
              const peta = node.parentElement.closest('.footer-map-link');
              const latarTeks = peta ? [getComputedStyle(peta.closest('.footer-map')).backgroundColor] : latar;
              hasil.push({ area, teks: node.textContent.trim().slice(0, 48), rasio: Math.min(...latarTeks.map((x) => rasio(warna, x))) });
            }
          };
          if (pita) {
            const dasar = getComputedStyle(document.documentElement).getPropertyValue('--bx-blue-band').trim();
            const gradien = getComputedStyle(pita, '::after').backgroundImage.match(/rgb\\([^)]*\\)|#[0-9a-fA-F]{6}/)?.[0];
            periksa(pita, [dasar, ...(gradien ? [gradien] : [])], 'pita');
          }
          const kaki = document.querySelector('.site-footer');
          if (kaki) periksa(kaki, [getComputedStyle(kaki).backgroundColor], 'kaki');
          return hasil;
        }"""
    )


def _periksa_halaman(halaman) -> None:
    expect(halaman.locator("h1")).to_have_count(1)
    assert halaman.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1")
    kontras = _kontras_pita_dan_kaki(halaman)
    assert any(item["area"] == "kaki" for item in kontras), "teks kaki halaman tidak ditemukan"
    if halaman.locator(".page-band").count():
        assert any(item["area"] == "pita" for item in kontras), "teks pita judul tidak ditemukan"
    gagal = [item for item in kontras if item["rasio"] < 4.5]
    assert not gagal, f"teks pita/kaki di bawah 4,5:1: {gagal}"


def test_preferensi_gelap_tetap_menampilkan_portal_terang(halaman):
    halaman.emulate_media(color_scheme="dark", reduced_motion="reduce")
    halaman.goto("/#/capaian")
    expect(halaman.get_by_role("heading", name="Evaluasi Capaian", level=1)).to_be_visible()
    assert halaman.evaluate("getComputedStyle(document.documentElement).colorScheme") == "light"
    _periksa_halaman(halaman)


def test_mutu_data_ponsel_320_tanpa_luapan(halaman):
    halaman.set_viewport_size({"width": 320, "height": 844})
    halaman.goto("/#/validitas")
    expect(halaman.locator(".portal-validity-row").first).to_be_visible()
    _periksa_halaman(halaman)

    bidang = halaman.locator(".portal-search-field").bounding_box()
    baris = halaman.locator(".portal-validity-toolbar").bounding_box()
    assert bidang is not None and baris is not None
    assert abs(bidang["width"] - baris["width"]) <= 1
    for selector in ("#validitas-wilayah", "#validitas-cari"):
        kontrol = halaman.locator(selector).bounding_box()
        assert kontrol is not None and 44 <= kontrol["height"] <= 64, selector


def test_tata_letak_dan_kontras_seluruh_permukaan_portal(halaman, halaman_lain):
    halaman.emulate_media(reduced_motion="reduce", color_scheme="light")
    for lebar, tinggi in UKURAN:
        halaman.set_viewport_size({"width": lebar, "height": tinggi})
        for nama, rute, judul in RUTE:
            halaman.goto(f"/#{rute}")
            expect(halaman.locator("h1")).to_contain_text(judul)
            if nama == "detail-tidak-ada":
                expect(halaman.get_by_text("Indikator tidak ditemukan")).to_be_visible()
            expect(halaman.locator(".chart-skeleton")).to_have_count(0)
            if rute == "/validitas":
                baris = ".portal-validity-mobile .portal-validity-row" if lebar < 768 else ".validity-table tbody tr"
                expect(halaman.locator(baris).first).to_be_visible()
            halaman.evaluate("document.fonts.ready")
            _periksa_halaman(halaman)

    for peran, username in (
        ("admin", "admin"),
        ("operator", "operator"),
        ("verifikator", "verifikator"),
    ):
        pribadi = halaman_lain()
        pribadi.emulate_media(reduced_motion="reduce", color_scheme="light")
        masuk_ui(pribadi, username, SANDI)
        expect(pribadi.locator(".operator-menu")).to_be_visible()
        if peran == "admin":
            expect(pribadi.locator('[data-uji^="akun-"]').first).to_be_visible()
        elif peran == "operator":
            expect(pribadi.locator('[data-uji="form-usulan"]')).to_be_visible()
        for lebar, tinggi in UKURAN:
            pribadi.set_viewport_size({"width": lebar, "height": tinggi})
            expect(pribadi.locator("h1")).to_be_visible()
            pribadi.evaluate("document.fonts.ready")
            pribadi.evaluate("window.scrollTo(0, 0)")
            _periksa_halaman(pribadi)
