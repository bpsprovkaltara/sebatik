"""Regresi gambar portal dengan dunia uji segar dan Chrome yang sudah terbuka.

Perbarui acuan secara eksplisit:
SEBATIK_E2E_CDP=auto SEBATIK_E2E_UPDATE_VISUAL=1 \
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


def _kontras_pita(halaman) -> float | None:
    return halaman.evaluate(
        """() => {
          const pita = document.querySelector('.page-band');
          if (!pita) return null;
          const judul = pita.querySelector('h1');
          if (!judul) return 0;
          const teks = getComputedStyle(judul).color.match(/[\\d.]+/g).slice(0, 3).map(Number);
          const latar = getComputedStyle(document.documentElement)
            .getPropertyValue('--bx-blue-band').trim();
          const hex = latar.replace('#', '');
          const warna = [0, 2, 4].map((awal) => parseInt(hex.slice(awal, awal + 2), 16));
          const cahaya = (rgb) => rgb.map((v) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          }).reduce((jumlah, v, i) => jumlah + v * [0.2126, 0.7152, 0.0722][i], 0);
          const a = cahaya(teks), b = cahaya(warna);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        }"""
    )


def _periksa_halaman(halaman) -> None:
    expect(halaman.locator("h1")).to_have_count(1)
    assert halaman.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1")
    kontras = _kontras_pita(halaman)
    assert kontras is None or kontras >= 4.5, f"kontras pita judul {kontras:.2f}:1"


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
        assert lama.size == baru.size, f"Ukuran {nama} berubah: {lama.size} → {baru.size}"
        beda = ImageChops.difference(lama, baru)
        piksel = sum(1 for nilai in beda.getdata() if max(nilai[:3]) > 8)
        rasio = piksel / (lama.width * lama.height)
        if rasio > 0.005:
            hasil = FOLDER / "selisih"
            hasil.mkdir(parents=True, exist_ok=True)
            beda.save(hasil / f"{nama}.png")
            pytest.fail(f"{nama}: {rasio:.2%} piksel berubah; lihat {hasil / (nama + '.png')}")


def test_seluruh_permukaan_portal(halaman, halaman_lain):
    halaman.emulate_media(reduced_motion="reduce", color_scheme="light")
    for lebar, tinggi in UKURAN:
        halaman.set_viewport_size({"width": lebar, "height": tinggi})
        for nama, rute, judul in RUTE:
            halaman.goto(f"/#{rute}")
            expect(halaman.locator("h1")).to_contain_text(judul)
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
