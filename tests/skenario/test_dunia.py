"""Dunia skenario benar-benar terisolasi per tes dan setiap peran dapat masuk."""

from __future__ import annotations

from .aktor import harus
from .benih import BULUNGAN


def test_setiap_peran_benih_dapat_masuk(admin, verifikator, operator, operator_lain, operator_provinsi):
    for aktor in (admin, verifikator, operator, operator_lain, operator_provinsi):
        assert harus(aktor.get("/api/v1/auth/saya"), 200).json()["username"] == aktor.username


def test_perubahan_satu_tes_tidak_bocor_bagian_1(admin):
    harus(admin.buat_akun("penanda.isolasi", "OPERATOR", BULUNGAN), 200)


def test_perubahan_satu_tes_tidak_bocor_bagian_2(admin):
    daftar = harus(admin.get("/api/v1/admin/pengguna"), 200).json()["data"]
    assert "penanda.isolasi" not in {akun["username"] for akun in daftar}
