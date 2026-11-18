"""Bukti skill: operator mengirim usulan dan baris tersimpan di DB uji."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from playwright.sync_api import expect
from skenario.benih import SANDI
from skenario.berkas import PDF_MINI

from backend.app.models.tata_kelola import UsulanNilai

from .langkah import id_dari, masuk_ui, pilih_opsi

pytestmark = pytest.mark.e2e


def test_verify_operator_usulan(halaman, server, tmp_path):
    """Aksi UI harus menghasilkan status dan data yang sama di SQLite disposable."""
    bukti = tmp_path / "bukti-uji.pdf"
    bukti.write_bytes(PDF_MINI)
    masuk_ui(halaman, "operator", SANDI)
    form = halaman.locator('[data-uji="form-usulan"]')
    pilih_opsi(halaman, "Indikator yang dikirim", "PDRB per Kapita")
    form.locator('input[name="tahun"]').fill("2025")
    form.locator('input[name="nilai"]').fill("123.45")
    form.locator('input[name="sumber"]').fill("Bukti verifikasi fiktif")
    form.locator('input[name="bukti"]').set_input_files(str(bukti))
    form.get_by_role("button", name="Tinjau usulan").click()
    expect(form.get_by_text("Periksa sebelum dikirim")).to_be_visible()
    form.get_by_role("button", name="Kirim untuk disetujui").click()
    pesan = halaman.locator('[data-uji="pesan"]')
    expect(pesan).to_contain_text("dikirim untuk verifikasi")
    usulan_id = id_dari(pesan.inner_text())
    with server.dunia.sesi() as sesi:
        usulan = sesi.get(UsulanNilai, usulan_id)
        assert usulan is not None
        assert usulan.status == "MENUNGGU_VERIFIKASI"
        assert usulan.wilayah_kode == "6501"
        assert float(usulan.nilai) == 123.45
        hasil = {"id": usulan.id, "status": usulan.status, "wilayah": usulan.wilayah_kode, "nilai": str(usulan.nilai)}
    folder = Path("test-results/verify/usulan")
    folder.mkdir(parents=True, exist_ok=True)
    halaman.screenshot(path=str(folder / "screenshot.png"), full_page=True)
    (folder / "aria.yml").write_text(halaman.locator("body").aria_snapshot(), encoding="utf-8")
    (folder / "db.json").write_text(json.dumps(hasil, indent=2) + "\n", encoding="utf-8")
