"""E2E peran admin: akun, unggahan Excel, dan hapus indikator."""

from __future__ import annotations

import pytest
from playwright.sync_api import expect
from skenario.aktor import harus
from skenario.benih import SANDI, SANDI_AWAL
from skenario.berkas import workbook_master

from .langkah import masuk_ui, pilih_opsi

pytestmark = pytest.mark.e2e


@pytest.mark.kasus("KB-01")
def test_admin_membuat_operator_kabupaten_lewat_form(halaman):
    masuk_ui(halaman, "admin", SANDI)
    form = halaman.locator('[data-uji="form-akun"]')
    form.locator('input[name="username"]').fill("operator.e2e")
    form.locator('input[name="nama"]').fill("Operator E2E")
    form.locator('input[name="password"]').fill(SANDI_AWAL)
    form.locator('select[name="peran"]').select_option("OPERATOR")
    pilih_opsi(halaman, "Wilayah operator", "Bulungan")
    form.get_by_role("button", name="Buat akun").click()

    expect(halaman.locator('[data-uji="pesan"]')).to_contain_text("Akun operator.e2e dibuat")
    expect(halaman.locator('[data-uji="akun-operator.e2e"]')).to_be_visible()


@pytest.mark.kasus("KB-25")
def test_batal_pratinjau_menolak_unggahan(halaman, tmp_path):
    master = tmp_path / "master.xlsx"
    master.write_bytes(workbook_master())
    masuk_ui(halaman, "admin", SANDI)
    halaman.locator('[data-uji="input-berkas"]').set_input_files(str(master))
    halaman.locator('[data-uji="tombol-pratinjau"]').click()
    expect(halaman.locator('[data-uji="pratinjau"]')).to_be_visible()

    halaman.locator('[data-uji="tombol-batal"]').click()
    expect(halaman.locator('[data-uji^="status-unggahan-"]').first).to_contain_text(
        "ditolak — Dibatalkan admin saat pratinjau"
    )


@pytest.mark.kasus("KB-17")
def test_hapus_indikator_dengan_antrean_ditolak_dengan_pesan(halaman, server):
    operator = server.dunia.aktor("operator.6501")
    harus(operator.kirim_usulan("ISV-003"), 200)

    masuk_ui(halaman, "admin", SANDI)
    halaman.locator('[data-uji="hapus-ISV-003"]').click()
    halaman.get_by_role("button", name="Ya, hapus").click()

    expect(halaman.get_by_text("Masih ada 1 usulan menunggu")).to_be_visible()
    expect(halaman.locator('[data-uji="hapus-ISV-003"]')).to_be_visible()
