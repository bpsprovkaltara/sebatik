"""Tes perintah seed: idempoten dan tidak pernah menyetel ulang sandi."""

from __future__ import annotations

import pytest

from backend.app.cli import (
    OPERATOR_PER_WILAYAH,
    PANJANG_SANDI_SEED,
    VERIFIKATOR_PROVINSI,
    WILAYAH_KALTARA,
    pastikan_wilayah,
    sandi_acak,
    seed_akun,
)
from backend.app.models import KODE_PROVINSI, Peran
from backend.app.repositories import pengguna as repo_pengguna
from backend.app.security import verifikasi_password


def test_sandi_acak_panjang_dan_tidak_berulang():
    satu, dua = sandi_acak(), sandi_acak()
    assert len(satu) == PANJANG_SANDI_SEED
    assert satu != dua


def test_seed_membuat_admin_dan_operator_tiap_wilayah(session):
    pastikan_wilayah(session)
    baru = seed_akun(session)

    diharapkan = 1 + VERIFIKATOR_PROVINSI + len(WILAYAH_KALTARA) * OPERATOR_PER_WILAYAH
    assert len(baru) == diharapkan
    username = {nama for nama, _ in baru}
    assert "admin" in username
    assert "operator.6501.1" in username


def test_seed_membuat_verifikator_di_provinsi(session):
    """Instalasi baru tanpa akun ini tidak punya pemutus usulan sama sekali."""
    pastikan_wilayah(session)
    baru = dict(seed_akun(session))

    assert "verifikator.65.1" in baru
    akun = repo_pengguna.ambil_untuk_login(session, "verifikator.65.1")
    assert akun.peran == Peran.VERIFIKATOR
    assert akun.wilayah_kode == KODE_PROVINSI


def test_sandi_yang_dicetak_benar_benar_dapat_dipakai(session):
    pastikan_wilayah(session)
    baru = dict(seed_akun(session))
    akun = repo_pengguna.ambil_untuk_login(session, "admin")
    assert verifikasi_password(baru["admin"], akun.password_hash)


def test_seluruh_akun_seed_wajib_ganti_sandi(session):
    pastikan_wilayah(session)
    seed_akun(session)
    for akun, _ in repo_pengguna.daftar_dengan_wilayah(session):
        assert akun.harus_ganti_password is True


def test_menjalankan_ulang_tidak_membuat_akun_baru(session):
    pastikan_wilayah(session)
    seed_akun(session)
    assert seed_akun(session) == []


def test_menjalankan_ulang_tidak_mengubah_sandi_yang_ada(session):
    """Seed ulang saat pemasangan tidak boleh mengunci pengguna yang aktif."""
    pastikan_wilayah(session)
    seed_akun(session)
    akun = repo_pengguna.ambil_untuk_login(session, "admin")
    hash_semula = akun.password_hash

    seed_akun(session)
    assert repo_pengguna.ambil_untuk_login(session, "admin").password_hash == hash_semula


def test_wilayah_sudah_terisi_migrasi(session):
    """Migrasi Alembic sudah menanam wilayah; seed tidak menduplikasinya."""
    assert pastikan_wilayah(session) == 0


@pytest.mark.parametrize("kode,nama", [(k, n) for k, n, _, _ in WILAYAH_KALTARA])
def test_operator_terhubung_ke_wilayahnya(session, kode: str, nama: str):
    pastikan_wilayah(session)
    seed_akun(session)
    akun = repo_pengguna.ambil_untuk_login(session, f"operator.{kode}.1")
    assert akun.wilayah_kode == kode
    assert nama in akun.nama


def test_seed_indikator_mengisi_saat_kosong(session, tmp_path):
    import json

    from backend.app.cli import seed_indikator
    from backend.app.repositories import indikator as repo_indikator

    berkas = tmp_path / "seed.json"
    berkas.write_text(
        json.dumps(
            {
                "indikator": [{"id_indikator": "ISV-001", "kategori": "ISV", "nomor": 1, "nama_indikator": "Contoh"}],
                "metadata_indikator": [{"id_indikator": "ISV-001"}],
                "nilai_indikator": [
                    {
                        "id_indikator": "ISV-001",
                        "wilayah_kode": "65",
                        "tahun": 2021,
                        "jenis": "realisasi",
                        "nilai": 100.0,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )

    jumlah = seed_indikator(session, berkas)

    assert jumlah == 1
    assert repo_indikator.jumlah(session) == 1


def test_seed_indikator_dilewati_saat_sudah_terisi(session, tmp_path):
    import json

    from backend.app.cli import seed_indikator
    from backend.app.models import Indikator
    from backend.app.repositories import indikator as repo_indikator

    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="Sudah ada"))
    session.flush()

    berkas = tmp_path / "seed.json"
    berkas.write_text(
        json.dumps({"indikator": [], "metadata_indikator": [], "nilai_indikator": []}),
        encoding="utf-8",
    )

    jumlah = seed_indikator(session, berkas)

    assert jumlah == 0
    assert repo_indikator.jumlah(session) == 1


def _seed_makro(tmp_path, isi):
    import json

    berkas = tmp_path / "seed.json"
    berkas.write_text(json.dumps({"indikator": isi}), encoding="utf-8")
    return berkas


def test_perbarui_kelompok_makro_mengisi_yang_kosong(session, tmp_path):
    from backend.app.cli import perbarui_kelompok_makro
    from backend.app.models import Indikator

    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="A"))
    session.add(
        Indikator(
            id_indikator="IUP-050",
            kategori="IUP",
            nomor=50,
            nama_indikator="B",
            kelompok_makro="Makro - Harga",
        )
    )
    session.flush()
    berkas = _seed_makro(
        tmp_path,
        [
            {"id_indikator": "ISV-001", "kelompok_makro": "Makro - Ekonomi"},
            {"id_indikator": "IUP-050", "kelompok_makro": "Makro - Harga"},
            {"id_indikator": "ISV-999", "kelompok_makro": "Makro - Ekonomi"},
        ],
    )

    ubah, lewat = perbarui_kelompok_makro(session, berkas)

    assert (ubah, lewat) == (1, 2)
    assert session.get(Indikator, "ISV-001").kelompok_makro == "Makro - Ekonomi"


def test_perbarui_kelompok_makro_tidak_menimpa_isi_dengan_null(session, tmp_path):
    from backend.app.cli import perbarui_kelompok_makro
    from backend.app.models import Indikator

    session.add(
        Indikator(
            id_indikator="ISV-001",
            kategori="ISV",
            nomor=1,
            nama_indikator="A",
            kelompok_makro="Inputan Admin",
        )
    )
    session.flush()
    berkas = _seed_makro(tmp_path, [{"id_indikator": "ISV-001", "kelompok_makro": None}])

    ubah, _ = perbarui_kelompok_makro(session, berkas)

    assert ubah == 0
    assert session.get(Indikator, "ISV-001").kelompok_makro == "Inputan Admin"


def _settings(**ubah):
    from backend.app.config import Settings

    return Settings(**ubah)


@pytest.mark.parametrize(
    ("ubah", "ditolak"),
    [
        ({"environment": "production"}, True),
        ({"database_url": "postgresql+psycopg://u:p@db:5432/sebatik"}, True),
        ({"database_url": "postgresql+psycopg://u:p@127.0.0.1:5432/kantor"}, True),
        ({"database_url": "sqlite:///tmp/kantor.db"}, True),
        ({"database_url": "postgresql+psycopg://u:p@localhost:5432/sebatik"}, False),
        ({"database_url": "postgresql+psycopg://u:p@localhost:5432/sebatik_fitur_dev"}, False),
        ({"database_url": "sqlite:///data/processed/sebatik.db"}, False),
    ],
)
def test_seed_dev_hanya_di_basis_data_dev_lokal(ubah, ditolak):
    from backend.app.cli import alasan_tolak_seed_dev

    assert (alasan_tolak_seed_dev(_settings(**ubah)) is not None) is ditolak


def test_seed_dev_membuat_akun_uji_seragam(session):
    from backend.app.akun_uji import AKUN_UJI, TEST_PASSWORD
    from backend.app.cli import seed_akun_uji
    from backend.app.models import Pengguna

    pastikan_wilayah(session)
    assert seed_akun_uji(session) == [akun.username for akun in AKUN_UJI]
    admin = repo_pengguna.ambil_untuk_login(session, "admin")
    assert verifikasi_password(TEST_PASSWORD, admin.password_hash)
    assert admin.harus_ganti_password is False
    nonaktif = session.query(Pengguna).filter_by(username="nonaktif").one()
    assert nonaktif.aktif is False
    # Idempoten: akun uji disegarkan, bukan digandakan.
    assert len(seed_akun_uji(session)) == len(AKUN_UJI)
    assert session.query(Pengguna).filter(Pengguna.nama.like("Uji %")).count() == len(AKUN_UJI)


def test_seed_dev_tidak_menimpa_admin_seed_tanpa_timpa(session):
    from backend.app.akun_uji import TEST_PASSWORD
    from backend.app.cli import seed_akun_uji

    pastikan_wilayah(session)
    seed_akun(session)
    assert "admin" not in seed_akun_uji(session)
    assert not verifikasi_password(TEST_PASSWORD, repo_pengguna.ambil_untuk_login(session, "admin").password_hash)

    assert "admin" in seed_akun_uji(session, timpa=True)
    assert verifikasi_password(TEST_PASSWORD, repo_pengguna.ambil_untuk_login(session, "admin").password_hash)
