"""Regresi portal publik pada fixture segar dan browser E2E terisolasi."""

from __future__ import annotations

import re

import pytest
from playwright.sync_api import expect

from .langkah import pilih_opsi

pytestmark = pytest.mark.e2e


def test_navigasi_seluler_menjaga_fokus_dan_tidak_meluap(halaman):
    halaman.set_viewport_size({"width": 390, "height": 844})
    halaman.goto("/#/")
    pemicu = halaman.get_by_role("button", name="Menu navigasi")
    expect(pemicu).to_have_attribute("aria-expanded", "false")
    expect(halaman.get_by_role("navigation", name="Navigasi seluler")).to_have_count(0)
    pemicu.focus()
    halaman.keyboard.press("Tab")
    assert halaman.evaluate("!document.activeElement?.closest('[aria-label=\"Navigasi seluler\"]')")

    pemicu.click()
    nav = halaman.get_by_role("navigation", name="Navigasi seluler")
    expect(nav).to_be_visible()
    assert nav.locator("a").first.evaluate("node => node === document.activeElement")
    halaman.keyboard.press("Escape")
    expect(nav).to_have_count(0)
    assert pemicu.evaluate("node => node === document.activeElement")
    assert halaman.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_preferensi_gelap_tetap_memakai_token_portal_terang(halaman):
    halaman.emulate_media(color_scheme="light")
    halaman.goto("/#/capaian")
    expect(halaman.locator("h1")).to_be_visible()
    warna = "getComputedStyle(document.documentElement).getPropertyValue('--background').trim()"
    terang = halaman.evaluate(warna)
    halaman.emulate_media(color_scheme="dark")
    assert halaman.evaluate(warna) == terang
    assert halaman.locator("html").get_attribute("data-theme") is None


@pytest.mark.parametrize("lebar", [320, 390])
def test_mutu_data_kartu_seluler_dan_pencarian(halaman, lebar):
    halaman.set_viewport_size({"width": lebar, "height": 844})
    halaman.goto("/#/validitas")
    expect(halaman.get_by_role("heading", name="Mutu Data", level=1)).to_be_visible()
    kartu = halaman.locator(".portal-validity-mobile .portal-validity-row").first
    expect(kartu).to_be_visible()
    expect(kartu.locator(".portal-validity-name")).not_to_be_empty()
    expect(kartu.locator("small").first).not_to_be_empty()
    for label in ["Instansi pengampu", "Validasi", "Pembaruan", "Status indikator", "Metadata"]:
        expect(kartu.get_by_text(label, exact=True)).to_be_visible()
    expect(kartu.locator("dt")).to_have_count(5)
    assert kartu.locator("small").first.inner_text()
    cari = halaman.get_by_label("Cari indikator")
    bidang = halaman.locator(".portal-search-field").bounding_box()
    baris = halaman.locator(".portal-validity-toolbar").bounding_box()
    assert bidang is not None and baris is not None
    assert abs(bidang["width"] - baris["width"]) <= 1
    assert 44 <= cari.evaluate("node => node.getBoundingClientRect().height") <= 64
    for kontrol in (
        halaman.get_by_role("button", name="Menu navigasi"),
        halaman.get_by_label("Wilayah"),
        kartu.locator(".metadata-eye"),
    ):
        assert 44 <= kontrol.evaluate("node => node.getBoundingClientRect().height") <= 64
    assert halaman.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_evaluasi_mempertahankan_konteks_dan_tabel_data(halaman):
    halaman.goto("/#/capaian")
    nav = halaman.get_by_role("navigation", name="Mode evaluasi")
    expect(nav).to_be_visible()
    expect(nav.get_by_role("link", name="Insight")).to_be_visible()
    expect(nav.get_by_role("link", name="Analitik")).to_be_visible()
    panel = halaman.locator(".viz-panel").filter(has=halaman.get_by_role("button", name="Lihat tabel data")).first
    panel.get_by_role("button", name="Lihat tabel data").click()
    expect(panel.get_by_role("table")).to_be_visible()
    # Fixture ISV-001 mempunyai realisasi 101 pada 2024; batang perubahan
    # memakai seri yang sama dengan baris tabel, bukan data contoh terpisah.
    baris_2024 = panel.get_by_role("row").filter(has_text="2024")
    expect(baris_2024).to_contain_text("101")
    expect(panel.locator(".recharts-bar-rectangle")).to_have_count(1)

    pilih_opsi(halaman, "Wilayah", "Bulungan")
    expect(halaman).to_have_url(re.compile(r"wilayah_kode=6501"))
    nav.get_by_role("link", name="Insight").click()
    expect(halaman).to_have_url(re.compile(r"wilayah_kode=6501"))
    halaman.get_by_role("navigation", name="Mode evaluasi").get_by_role("link", name="Analitik").click()
    expect(halaman).to_have_url(re.compile(r"wilayah_kode=6501"))


def test_konteks_tahun_dan_wilayah_bertahan_saat_kembali_dari_analitik(halaman):
    halaman.goto("/#/capaian?indikator=ISV-001&tahun=2024&wilayah_kode=6501")
    expect(halaman.get_by_role("heading", name="Evaluasi Capaian", level=1)).to_be_visible()
    nav = halaman.get_by_role("navigation", name="Mode evaluasi")
    nav.get_by_role("link", name="Insight").click()
    expect(halaman).to_have_url(re.compile(r"tahun=2024"))
    halaman.get_by_role("navigation", name="Mode evaluasi").get_by_role("link", name="Analitik").click()
    nav = halaman.get_by_role("navigation", name="Mode evaluasi")
    nav.get_by_role("link", name="Capaian").click()
    expect(halaman).to_have_url(re.compile(r"indikator=ISV-001"))
    expect(halaman).to_have_url(re.compile(r"tahun=2024"))
    expect(halaman).to_have_url(re.compile(r"wilayah_kode=6501"))


@pytest.mark.parametrize("width,height", [(1440, 1000), (390, 844)])
@pytest.mark.parametrize(
    "route,title",
    [
        ("/", "Data Indikator Pembangunan"),
        ("/indikator", "Jelajah Indikator"),
        ("/capaian", "Evaluasi Capaian"),
        ("/insight", "Insight Wilayah"),
        ("/validitas", "Mutu Data"),
        ("/analitik", "Analitik Lanjutan"),
        ("/detail/ISV-001", None),
        ("/detail/tidak-sah", "Detail Indikator"),
    ],
)
def test_rute_publik_tanpa_luapan(halaman, width, height, route, title):
    halaman.set_viewport_size({"width": width, "height": height})
    halaman.goto(f"/#{route}")
    if title:
        expect(halaman.locator("h1")).to_contain_text(title)
    else:
        expect(halaman.locator("h1")).to_be_visible()
    if route == "/masuk":
        expect(halaman).to_have_title("Masuk ke SEBATIK")
    assert halaman.evaluate("document.documentElement.scrollWidth <= innerWidth")
