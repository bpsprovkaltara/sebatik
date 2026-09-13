"""Skenario admin mengelola akun, dan dampaknya pada sesi pengguna."""

from __future__ import annotations

import pytest

from .aktor import harus
from .benih import BULUNGAN, MALINAU, NUNUKAN, SANDI, SANDI_AWAL, SANDI_RESET

SANDI_BARU = "Sandi-Baru-Operator-2026!"


@pytest.mark.kasus("KB-01")
def test_admin_membuat_operator_kabupaten_yang_wajib_ganti_sandi(dunia, admin):
    harus(admin.buat_akun("operator.baru", "OPERATOR", BULUNGAN), 200)
    baru = dunia.aktor("operator.baru", SANDI_AWAL, masuk=False)
    assert harus(baru.masuk(), 200).json()["harus_ganti_password"] is True
    assert baru.get("/api/v1/admin/usulan").status_code == 403


@pytest.mark.kasus("KB-03")
@pytest.mark.parametrize("wilayah", [BULUNGAN, None])
def test_verifikator_hanya_boleh_di_provinsi(admin, wilayah):
    assert admin.buat_akun("verifikator.salah", "VERIFIKATOR", wilayah).status_code == 422


@pytest.mark.kasus("KB-05")
@pytest.mark.parametrize("wilayah", ["9999", NUNUKAN, None])
def test_operator_butuh_wilayah_yang_ada_dan_aktif(admin, wilayah):
    assert admin.buat_akun("operator.salah", "OPERATOR", wilayah).status_code == 422


@pytest.mark.kasus("KB-06")
def test_username_ganda_ditolak_tetapi_beda_huruf_dianggap_akun_lain(admin):
    harus(admin.buat_akun("operator.kembar", "OPERATOR", BULUNGAN), 200)
    assert admin.buat_akun("operator.kembar", "OPERATOR", MALINAU).status_code == 409
    # Dikunci (spec KB-06): username dicocokkan persis, peka huruf besar-kecil.
    harus(admin.buat_akun("Operator.Kembar", "OPERATOR", MALINAU), 200)


@pytest.mark.kasus("KB-07")
def test_sandi_awal_terlalu_pendek_ditolak(admin):
    assert admin.buat_akun("operator.pendek", "OPERATOR", BULUNGAN, sandi="pendek123").status_code == 422


@pytest.mark.kasus("KB-08")
def test_akun_nonaktif_kehilangan_seluruh_jalur_sesi(admin, operator):
    pengguna_id = admin.id_akun("operator.6501")
    harus(admin.ubah_status(pengguna_id, False), 200)

    assert operator.get("/api/v1/auth/saya").status_code == 401
    assert operator.segarkan().status_code == 401
    assert operator.masuk().status_code == 401

    harus(admin.ubah_status(pengguna_id, True), 200)
    harus(operator.masuk(), 200)


@pytest.mark.kasus("KB-09")
def test_admin_tidak_bisa_menonaktifkan_diri_tetapi_boleh_admin_lain(admin):
    assert admin.ubah_status(admin.id_akun("admin"), False).status_code == 422
    harus(admin.ubah_status(admin.id_akun("admin.dua"), False), 200)


@pytest.mark.kasus("KB-10")
def test_reset_sandi_memaksa_ganti_sebelum_bekerja(admin, operator):
    harus(admin.reset_sandi(admin.id_akun("operator.6501"), SANDI_RESET), 200)

    assert operator.masuk(SANDI).status_code == 401
    harus(operator.masuk(SANDI_RESET), 200)
    assert operator.get("/api/v1/admin/usulan").status_code == 403
    assert operator.get("/api/v1/usulan-massal").status_code == 403

    harus(operator.ganti_sandi(SANDI_RESET, SANDI_BARU), 200)
    harus(operator.get("/api/v1/admin/usulan"), 200)


@pytest.mark.kasus("KB-12")
def test_ganti_sandi_dengan_sandi_lama_salah(operator):
    assert operator.ganti_sandi("Sandi-Yang-Salah-2026!", SANDI_BARU).status_code == 401


@pytest.mark.kasus("KB-13")
def test_akun_yang_tidak_ada(admin):
    assert admin.ubah_status(99999, False).status_code == 404
    assert admin.reset_sandi(99999, SANDI_RESET).status_code == 404


@pytest.mark.kasus("KB-04")
@pytest.mark.parametrize("peran", ["PENGUNJUNG", "SUPERADMIN"])
def test_peran_di_luar_peran_internal_ditolak(admin, peran):
    # PENGUNJUNG adalah peran semu tamu; akun ber-peran itu terkunci selamanya
    # karena rute ganti sandi hanya menerima PERAN_INTERNAL.
    assert admin.buat_akun("akun.aneh", peran, BULUNGAN).status_code == 422


@pytest.mark.kasus("KB-11")
def test_ganti_sandi_ke_sandi_yang_sama_ditolak(admin, operator):
    assert operator.ganti_sandi(SANDI, SANDI).status_code == 422

    # Jalur yang paling berbahaya: sandi reset yang diketahui admin tidak boleh
    # "diganti" menjadi dirinya sendiri untuk melewati kewajiban ganti sandi.
    harus(admin.reset_sandi(admin.id_akun("operator.6501"), SANDI_RESET), 200)
    harus(operator.masuk(SANDI_RESET), 200)
    respons = operator.ganti_sandi(SANDI_RESET, SANDI_RESET)
    assert respons.status_code == 422
    assert "berbeda" in respons.json()["detail"]
    assert operator.get("/api/v1/admin/usulan").status_code == 403
