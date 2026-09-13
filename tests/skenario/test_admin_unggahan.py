"""Skenario admin mengunggah Excel master indikator."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from backend.app.config import settings
from backend.app.models import JenisNilai, NilaiIndikator

from .aktor import harus
from .benih import PROVINSI
from .berkas import workbook_master


@pytest.mark.kasus("KB-23")
def test_unggahan_melebihi_batas_ukuran_413(admin, monkeypatch):
    monkeypatch.setattr(settings, "max_unggah_bytes", 1024)
    assert admin.unggah_admin(b"x" * 2048).status_code == 413


def _riwayat(admin) -> dict[int, dict]:
    return {baris["id"]: baris for baris in harus(admin.get("/api/v1/admin/unggah"), 200).json()["data"]}


@pytest.mark.kasus("KB-25")
def test_tolak_unggahan_tidak_mengubah_angka(dunia, admin):
    isi = workbook_master(
        nilai=[["ISV-001", "ISV", "Kelompok", "1", "Indikator ISV-001", "Realisasi", 2024, 999, None, None]]
    )
    unggahan_id = harus(admin.unggah_admin(isi), 200).json()["id"]

    assert admin.tolak_unggahan(unggahan_id, "  ").status_code == 422
    harus(admin.tolak_unggahan(unggahan_id, "Berkas keliru"), 200)
    assert admin.setujui_unggahan(unggahan_id).status_code == 404
    assert admin.tolak_unggahan(unggahan_id, "lagi").status_code == 404

    baris = _riwayat(admin)[unggahan_id]
    assert baris["status"] == "DITOLAK"
    assert baris["alasan_penolakan"] == "Berkas keliru"
    assert baris["ditolak_pada"]
    with dunia.sesi() as sesi:
        nilai = sesi.scalars(
            select(NilaiIndikator.nilai).where(
                NilaiIndikator.id_indikator == "ISV-001",
                NilaiIndikator.wilayah_kode == PROVINSI,
                NilaiIndikator.tahun == 2024,
                NilaiIndikator.jenis == JenisNilai.REALISASI,
            )
        ).one()
    assert nilai == 101.0


@pytest.mark.kasus("KB-26")
def test_menyetujui_unggahan_baru_menggugurkan_yang_lebih_lama(admin):
    lama = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    baru = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    harus(admin.setujui_unggahan(baru), 200)

    assert admin.setujui_unggahan(lama).status_code == 404
    baris = _riwayat(admin)[lama]
    assert baris["status"] == "DITOLAK"
    assert baris["alasan_penolakan"] == f"Digantikan unggahan #{baru}"


@pytest.mark.kasus("KB-26")
def test_menyetujui_unggahan_lama_tidak_menggugurkan_yang_lebih_baru(admin):
    lama = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    baru = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    harus(admin.setujui_unggahan(lama), 200)
    harus(admin.setujui_unggahan(baru), 200)
