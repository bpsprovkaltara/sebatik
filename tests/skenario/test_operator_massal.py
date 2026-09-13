"""Skenario operator mengirim berkas Pemenuhan Data (usulan massal)."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from backend.app.config import settings
from backend.app.models import JenisNilai, NilaiIndikator

from .aktor import harus
from .benih import BULUNGAN, PROVINSI
from .berkas import workbook_pemenuhan


@pytest.mark.kasus("KB-41")
def test_berkas_massal_melebihi_batas_ukuran_413(operator, monkeypatch):
    monkeypatch.setattr(settings, "max_unggah_bytes", 1024)
    assert operator.unggah_massal(b"x" * 2048).status_code == 413


@pytest.mark.kasus("KB-46")
def test_batch_menimpa_nilai_usulan_tunggal_dengan_asal_terlihat(dunia, operator, verifikator):
    usulan_id = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="150"), 200).json()["id"]
    harus(verifikator.putuskan(usulan_id, "DISETUJUI"), 200)

    batch = harus(operator.unggah_massal(workbook_pemenuhan(BULUNGAN, nilai_2024=209.057)), 200).json()
    berubah = [
        baris
        for baris in batch["diff"]["nilai_berubah"]
        if baris["id"] == "ISV-001" and baris["tahun"] == 2024 and baris["jenis"] == "realisasi"
    ]
    assert berubah and berubah[0]["asal"] == f"usulan#{usulan_id}"

    harus(verifikator.putuskan_massal(batch["id"], "DISETUJUI"), 200)
    with dunia.sesi() as sesi:
        baris = sesi.scalars(
            select(NilaiIndikator).where(
                NilaiIndikator.id_indikator == "ISV-001",
                NilaiIndikator.wilayah_kode == BULUNGAN,
                NilaiIndikator.tahun == 2024,
                NilaiIndikator.jenis == JenisNilai.REALISASI,
                NilaiIndikator.periode.is_(None),
            )
        ).one()
    assert baris.nilai == 209.057
    # Dikunci (spec KB-46): batch tidak membawa provenansi usulan tunggal.
    assert baris.usulan_id is None


@pytest.mark.kasus("KB-02")
def test_operator_provinsi_tidak_memakai_usulan_massal(operator_provinsi):
    template = operator_provinsi.unduh_template()
    assert template.status_code == 422
    assert "kabupaten/kota" in template.json()["detail"]
    assert operator_provinsi.unggah_massal(workbook_pemenuhan(PROVINSI)).status_code == 422


@pytest.mark.kasus("KB-02")
def test_operator_provinsi_tetap_boleh_usulan_tunggal(operator_provinsi):
    usulan_id = harus(operator_provinsi.kirim_usulan("ISV-001", nilai="101.5"), 200).json()["id"]
    baris = next(x for x in operator_provinsi.daftar_usulan() if x["id"] == usulan_id)
    assert baris["wilayah_kode"] == PROVINSI


@pytest.mark.kasus("KB-43")
@pytest.mark.parametrize("sel", ["nan", "inf", "#DIV/0!"])
def test_sel_bukan_angka_hingga_ditolak(operator, sel):
    assert operator.unggah_massal(workbook_pemenuhan(BULUNGAN, nilai_2024=sel)).status_code == 422
