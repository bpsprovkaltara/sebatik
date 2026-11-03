"""Smoke matriks peran: tiap akun uji membuka ruang kerjanya dan ditolak di bagian peran lain.

Login lewat UI terjadi sekali per akun (fixture `status_masuk`), lalu
`storageState`-nya dipakai ulang oleh setiap tes, setara setup project
Playwright. Server dipakai bersama satu modul karena tes di sini tidak
mengubah data.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
from playwright.sync_api import expect
from skenario.benih import SANDI

from .conftest import FOLDER_GAGAL, Server, pabrik_halaman, simpan_jejak
from .langkah import masuk_ui, periksa_axe

pytestmark = pytest.mark.e2e

# Pelanggaran axe yang sudah diketahui: aturan -> issue. Hapus entri saat issue-nya selesai.
# TODO(#86): ganti URL dengan nomor issue setelah issue dibuat (draft di PR).
AXE_RUANG_KERJA = {"color-contrast": "https://github.com/bpsprovkaltara/sebatik/issues/BELUM-DIBUAT-kontras"}
AXE_BERANDA = {"aria-valid-attr-value": "https://github.com/bpsprovkaltara/sebatik/issues/BELUM-DIBUAT-aria-controls"}

BAGIAN_OPERATOR = ["Ringkasan", "Input satuan", "Riwayat usulan", "Import massal"]

# username -> (label navigasi ruang kerja, bagian milik peran lain, endpoint peran lain)
MATRIKS: dict[str, tuple[list[str], str, str]] = {
    "admin": (
        ["Ringkasan", "Pengguna", "Unggah master", "Antrean", "Audit", "Indikator"],
        "verifikasi-massal",
        "/api/v1/usulan-massal/template",
    ),
    "verifikator": (["Verifikasi satuan", "Verifikasi massal"], "pengguna", "/api/v1/admin/pengguna"),
    "operator": (BAGIAN_OPERATOR, "pengguna", "/api/v1/admin/pengguna"),
    "operator2": (BAGIAN_OPERATOR, "pengguna", "/api/v1/admin/pengguna"),
    "tanpaunit": (BAGIAN_OPERATOR, "verifikasi-satuan", "/api/v1/admin/pengguna"),
}

STATUS_DENGAN_TOKEN = """async (url) => {
  const token = localStorage.getItem("sebatik_token");
  const jawab = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  return jawab.status;
}"""


def _nav(page: Any) -> Any:
    return page.get_by_role("navigation", name="Bagian ruang kerja")


@pytest.fixture(scope="module")
def status_masuk(browser: Any, server_modul: Server, tmp_path_factory: pytest.TempPathFactory) -> dict[str, Path]:
    """Setup: login UI satu kali per akun, simpan storageState-nya."""
    folder = tmp_path_factory.mktemp("status-masuk")
    hasil: dict[str, Path] = {}
    for username in MATRIKS:
        konteks = browser.new_context(base_url=server_modul.url)
        konteks.tracing.start(screenshots=True, snapshots=True)
        page = konteks.new_page()
        try:
            masuk_ui(page, username, SANDI)
            expect(_nav(page)).to_be_visible(timeout=10_000)
        except Exception:
            # Kegagalan setup tidak lewat rep_call, jadi jejaknya disimpan di sini.
            simpan_jejak(konteks, page, FOLDER_GAGAL / f"status-masuk-{username}")
            raise
        hasil[username] = folder / f"{username}.json"
        konteks.storage_state(path=str(hasil[username]))
        konteks.tracing.stop()
        konteks.close()
    return hasil


@pytest.fixture
def buka_halaman(browser: Any, server_modul: Server, request: pytest.FixtureRequest) -> Iterator[Callable[..., Any]]:
    with pabrik_halaman(browser, server_modul.url, request) as buka:
        yield buka


@pytest.mark.parametrize("username", list(MATRIKS))
def test_peran_membuka_ruang_kerja_dan_ditolak_di_bagian_peran_lain(username, status_masuk, buka_halaman):
    bagian, bagian_asing, endpoint_asing = MATRIKS[username]
    page = buka_halaman(storage_state=str(status_masuk[username]))

    page.goto("/#/masuk")
    tautan = _nav(page).get_by_role("link")
    # Awalan saja: label verifikasi membawa penghitung "N menunggu".
    expect(tautan).to_have_text([re.compile(f"^{re.escape(label)}") for label in bagian])
    expect(tautan.first).to_have_attribute("aria-current", "page")
    periksa_axe(page, AXE_RUANG_KERJA)

    # Bagian peran lain lewat URL: tidak dirender, navigasi kembali ke bagian sendiri.
    page.goto(f"/#/masuk?bagian={bagian_asing}")
    expect(_nav(page)).to_be_visible()
    expect(page.locator(f"#{bagian_asing}")).to_have_count(0)
    expect(tautan.first).to_have_attribute("aria-current", "page")

    # Server menolak dengan sesi yang sama, bukan hanya UI yang menyembunyikan.
    assert page.evaluate(STATUS_DENGAN_TOKEN, endpoint_asing) == 403


def test_akun_nonaktif_tidak_bisa_masuk(halaman):
    masuk_ui(halaman, "nonaktif", SANDI)
    expect(halaman.locator('[data-uji="pesan"]')).to_be_visible()
    expect(halaman.locator('[data-uji="form-masuk"]')).to_be_visible()
    expect(_nav(halaman)).to_have_count(0)


def test_beranda_publik_lolos_axe(halaman):
    halaman.goto("/#/")
    expect(halaman.get_by_role("heading", level=1)).to_be_visible()
    periksa_axe(halaman, AXE_BERANDA)
