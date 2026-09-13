"""Skenario admin mengelola indikator."""

from __future__ import annotations

import pytest

from backend.app.models import Indikator

from .aktor import harus
from .benih import BULUNGAN
from .berkas import workbook_pemenuhan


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


@pytest.mark.kasus("KB-17")
def test_hapus_ditolak_selama_usulan_tunggal_menunggu(admin, operator, verifikator):
    usulan_id = harus(operator.kirim_usulan("ISV-001"), 200).json()["id"]

    respons = admin.hapus_indikator("ISV-001")
    assert respons.status_code == 409
    assert "1 usulan menunggu" in respons.json()["detail"]

    harus(verifikator.putuskan(usulan_id, "DITOLAK", "uji hapus"), 200)
    harus(admin.hapus_indikator("ISV-001"), 200)


@pytest.mark.kasus("KB-18")
def test_hapus_ditolak_selama_batch_massal_menunggu_memuat_indikator(admin, operator, verifikator):
    batch_id = harus(operator.unggah_massal(workbook_pemenuhan(BULUNGAN)), 200).json()["id"]

    assert admin.hapus_indikator("ISV-002").status_code == 409
    # Hanya indikator yang disebut berkas yang tertahan.
    harus(admin.hapus_indikator("ISV-003"), 200)

    harus(verifikator.putuskan_massal(batch_id, "DITOLAK", "uji hapus"), 200)
    harus(admin.hapus_indikator("ISV-002"), 200)


@pytest.mark.kasus("KB-21")
def test_periodisitas_berubah_sebelum_usulan_diputus(admin, operator, verifikator):
    usulan_id = harus(operator.kirim_usulan("ISV-002", tahun=2024, nilai="7.1", periode="2"), 200).json()["id"]
    harus(admin.perbarui_indikator("ISV-002", "Tingkat kemiskinan", periodisitas="TAHUNAN"), 200)

    respons = verifikator.putuskan(usulan_id, "DISETUJUI")
    assert respons.status_code == 409
    assert "Periodisitas" in respons.json()["detail"]

    harus(verifikator.putuskan(usulan_id, "DITOLAK", "periodisitas berubah"), 200)
