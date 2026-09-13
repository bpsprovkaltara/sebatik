"""Alur lintas peran: dari akun baru sampai angka yang dibaca publik."""

from __future__ import annotations

import pytest

from .aktor import harus
from .benih import BULUNGAN, MALINAU, NILAI_BULUNGAN_2024, SANDI_AWAL


def nilai_publik(publik, id_indikator: str, wilayah: str, tahun: int) -> float | None:
    """Angka yang dilihat halaman Capaian untuk satu wilayah dan tahun."""
    respons = harus(
        publik.get(f"/api/v1/capaian-explorer/{id_indikator}", params={"wilayah_kode": wilayah, "tahun": tahun}),
        200,
    )
    return respons.json()["nilai_tahun"]


@pytest.mark.kasus("KB-48")
def test_operator_baru_sampai_angka_tampil_di_capaian_wilayah(dunia, admin, verifikator, publik):
    assert nilai_publik(publik, "ISV-001", MALINAU, 2024) is None

    harus(admin.buat_akun("operator.alur", "OPERATOR", MALINAU), 200)
    baru = dunia.aktor("operator.alur", SANDI_AWAL)
    harus(baru.ganti_sandi(SANDI_AWAL, "Sandi-Operator-Alur-2026!"), 200)
    usulan_id = harus(baru.kirim_usulan("ISV-001", tahun=2024, nilai="321.5"), 200).json()["id"]
    assert nilai_publik(publik, "ISV-001", MALINAU, 2024) is None

    harus(verifikator.putuskan(usulan_id, "DISETUJUI"), 200)
    assert nilai_publik(publik, "ISV-001", MALINAU, 2024) == 321.5


@pytest.mark.kasus("KB-49")
def test_penolakan_terlihat_operator_dan_angka_publik_tetap(operator, verifikator, publik):
    assert nilai_publik(publik, "ISV-001", BULUNGAN, 2024) == NILAI_BULUNGAN_2024

    usulan_id = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="55"), 200).json()["id"]
    harus(verifikator.putuskan(usulan_id, "DITOLAK", "Sumber belum resmi"), 200)

    baris = next(x for x in operator.daftar_usulan() if x["id"] == usulan_id)
    assert baris["status"] == "DITOLAK"
    assert baris["alasan_verifikasi"] == "Sumber belum resmi"
    assert nilai_publik(publik, "ISV-001", BULUNGAN, 2024) == NILAI_BULUNGAN_2024
