"""Regresi gambar portal dengan dunia uji segar dan Chromium headless.

Perbarui acuan secara eksplisit:
SEBATIK_E2E_BROWSER=chromium-headless SEBATIK_E2E_UPDATE_VISUAL=1 \
  .venv-sebatik/bin/python -m pytest tests/e2e/test_e2e_visual.py
"""

from __future__ import annotations

import os
from io import BytesIO
from pathlib import Path

import pytest
from PIL import Image, ImageChops
from playwright.sync_api import expect
from skenario.benih import SANDI

from .langkah import masuk_ui

pytestmark = pytest.mark.e2e

UKURAN = ((1440, 1000), (390, 844))
WAKTU_ACUAN = "2026-10-20T00:00:00Z"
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
FOLDER = Path(__file__).resolve().parents[2] / "tmp" / "e2e" / "visual"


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


def _bandingkan(nama: str, gambar: bytes) -> None:
    FOLDER.mkdir(parents=True, exist_ok=True)
    acuan = FOLDER / "acuan" / f"{nama}.png"
    if os.environ.get("SEBATIK_E2E_UPDATE_VISUAL") == "1":
        acuan.parent.mkdir(parents=True, exist_ok=True)
        acuan.write_bytes(gambar)
        return
    assert acuan.exists(), f"Gambar acuan belum ada: {acuan}. Jalankan perintah pembaruan pada docstring."

    with Image.open(acuan) as lama, Image.open(BytesIO(gambar)) as baru:
        lama = lama.convert("RGBA")
        baru = baru.convert("RGBA")
        if lama.size != baru.size:
            ukuran = (max(lama.width, baru.width), max(lama.height, baru.height))
            lama_kanvas = Image.new("RGBA", ukuran, "white")
            baru_kanvas = Image.new("RGBA", ukuran, "white")
            lama_kanvas.paste(lama, (0, 0))
            baru_kanvas.paste(baru, (0, 0))
            hasil = FOLDER / "selisih"
            hasil.mkdir(parents=True, exist_ok=True)
            ImageChops.difference(lama_kanvas, baru_kanvas).save(hasil / f"{nama}.png")
            pytest.fail(f"Ukuran {nama} berubah: {lama.size} → {baru.size}; lihat {hasil / (nama + '.png')}")
        beda = ImageChops.difference(lama, baru)
        piksel = sum(1 for nilai in beda.getdata() if max(nilai[:3]) > 8)
        rasio = piksel / (lama.width * lama.height)
        # Chrome kadang meraster teks sedikit berbeda antarkonteks E2E;
        # 0,75% masih menangkap pergeseran panel dan perubahan tata letak.
        if rasio > 0.0075:
            hasil = FOLDER / "selisih"
            hasil.mkdir(parents=True, exist_ok=True)
            beda.save(hasil / f"{nama}.png")
            baru.save(hasil / f"{nama}-aktual.png")
            pytest.fail(f"{nama}: {rasio:.2%} piksel berubah; lihat {hasil / (nama + '.png')}")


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


def test_seluruh_permukaan_portal(halaman, halaman_lain):
    halaman.clock.set_fixed_time(WAKTU_ACUAN)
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
            halaman.mouse.move(0, 0)
            # Google Maps memuat tile/label dinamis dari origin eksternal.
            # Mask iframe agar regresi portal tetap stabil lintas sesi.
            gambar = halaman.screenshot(animations="disabled", mask=[halaman.locator("footer iframe")])
            _bandingkan(f"{nama}-{lebar}x{tinggi}", gambar)

    for peran, username in (
        ("admin", "admin"),
        ("operator", "operator.6501"),
        ("verifikator", "verifikator.65"),
    ):
        pribadi = halaman_lain()
        pribadi.clock.set_fixed_time(WAKTU_ACUAN)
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
            pribadi.mouse.move(0, 0)
            gambar = pribadi.screenshot(animations="disabled", mask=[pribadi.locator("footer iframe")])
            _bandingkan(f"ruang-kerja-{peran}-{lebar}x{tinggi}", gambar)
