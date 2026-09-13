"""Skenario admin mengelola indikator."""

from __future__ import annotations

import pytest

from backend.app.models import Indikator

from .aktor import harus


@pytest.mark.kasus("KB-20")
def test_koreksi_arah_baik_menandai_terverifikasi_dan_tercatat(dunia, admin):
    respons = harus(admin.koreksi_arah_baik("IUP-001", "TURUN"), 200)
    assert respons.json()["arah_baik"] == "TURUN"

    with dunia.sesi() as sesi:
        indikator = sesi.get(Indikator, "IUP-001")
        assert indikator.arah_baik == "TURUN"
        assert indikator.arah_baik_terverifikasi is True
    log = harus(admin.get("/api/v1/admin/log"), 200).json()["data"]
    assert any(baris["field"] == "arah_baik" and baris["id_indikator"] == "IUP-001" for baris in log)


@pytest.mark.kasus("KB-20")
@pytest.mark.parametrize("arah", ["naik", "MENDATAR"])
def test_arah_baik_selain_naik_turun_ditolak(admin, arah):
    assert admin.koreksi_arah_baik("IUP-001", arah).status_code == 422


@pytest.mark.kasus("KB-20")
def test_arah_baik_indikator_tak_dikenal_404(admin):
    assert admin.koreksi_arah_baik("ISV-404", "NAIK").status_code == 404
