"""Query repository usulan massal di atas skema hasil migrasi Alembic."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from backend.app.models import (
    Indikator,
    JenisNilai,
    KetersediaanWilayah,
    NilaiIndikator,
    Pengguna,
    Peran,
    StatusVerifikasi,
)
from backend.app.repositories import nilai as repo_nilai
from backend.app.repositories import tata_kelola as repo

BULUNGAN = "6501"
TARAKAN = "6571"


@pytest.fixture
def operator(session) -> Pengguna:
    """Operator berikut satu indikator dan satu nilai wilayah miliknya."""
    akun = Pengguna(
        username="operator.6501.uji",
        nama="Operator Bulungan",
        password_hash="x" * 60,
        peran=Peran.OPERATOR,
        wilayah_kode=BULUNGAN,
        harus_ganti_password=False,
    )
    session.add(akun)
    session.add(
        Indikator(
            id_indikator="ISV-001",
            kategori="ISV",
            nomor=1,
            nama_indikator="PDRB per Kapita",
            is_proxy=False,
            arah_baik_terverifikasi=False,
            status_verifikasi=StatusVerifikasi.DISETUJUI,
        )
    )
    session.flush()
    session.add(
        NilaiIndikator(
            id_indikator="ISV-001",
            wilayah_kode=BULUNGAN,
            tahun=2024,
            jenis=JenisNilai.REALISASI,
            nilai=209.057,
            status_verifikasi=StatusVerifikasi.DISETUJUI,
        )
    )
    session.flush()
    return akun


def _catat(session, operator: Pengguna, nama: str = "a.xlsx"):
    return repo.catat_usulan_massal(
        session,
        pengusul_id=operator.id,
        wilayah_kode=BULUNGAN,
        nama_file_asli=nama,
        path_arsip=f"/tmp/{nama}",
        checksum_sha256="a" * 64,
    )


def test_siklus_catat_ambil_putuskan(session, operator):
    massal = _catat(session, operator)
    session.flush()
    assert repo.ambil_usulan_massal_menunggu(session, massal.id) is not None

    repo.putuskan_usulan_massal(
        massal, keputusan=StatusVerifikasi.DISETUJUI, alasan=None, verifikator_id=operator.id, waktu=None
    )
    session.flush()
    assert repo.ambil_usulan_massal_menunggu(session, massal.id) is None
    assert repo.ambil_usulan_massal(session, massal.id).status == "DISETUJUI"


def test_daftar_massal_filter_pengusul_dan_join_username(session, operator):
    _catat(session, operator)
    session.flush()
    milik = repo.daftar_usulan_massal(session, pengusul_id=operator.id)
    assert len(milik) == 1
    assert milik[0][1] == "operator.6501.uji"  # username ikut terbawa
    assert repo.daftar_usulan_massal(session, pengusul_id=operator.id + 999) == []
    assert len(repo.daftar_usulan_massal(session)) == 1


def test_bukti_massal_dicatat_dan_dibaca_kembali(session, operator):
    massal = _catat(session, operator)
    session.flush()
    repo.catat_bukti_massal(
        session,
        massal_id=massal.id,
        nama_file="b.pdf",
        path_file="/tmp/b.pdf",
        mime_type="application/pdf",
        ukuran=9,
        checksum_sha256="b" * 64,
    )
    session.flush()
    daftar = repo.daftar_bukti_massal(session, massal.id)
    assert [b.nama_file for b in daftar] == ["b.pdf"]
    assert repo.ambil_bukti_massal(session, massal.id, daftar[0].id) is not None
    assert repo.ambil_bukti_massal(session, massal.id + 1, daftar[0].id) is None


def test_upsert_ketersediaan_wilayah(session, operator):
    repo.upsert_ketersediaan_wilayah(
        session, id_indikator="ISV-001", wilayah_kode=BULUNGAN, status="TERSEDIA", sumber="BPS", waktu=None
    )
    repo.upsert_ketersediaan_wilayah(
        session, id_indikator="ISV-001", wilayah_kode=BULUNGAN, status="TIDAK_TERSEDIA", sumber=None, waktu=None
    )
    session.flush()
    baris = session.scalars(select(KetersediaanWilayah).where(KetersediaanWilayah.id_indikator == "ISV-001")).all()
    assert len(baris) == 1  # upsert menimpa, bukan menduplikasi
    assert baris[0].status == "TIDAK_TERSEDIA"
    assert baris[0].sumber is None


def test_semua_nilai_wilayah_hanya_wilayah_diminta(session, operator):
    baris = repo_nilai.semua_nilai_wilayah(session, BULUNGAN)
    assert [(b.id_indikator, b.tahun, b.jenis) for b in baris] == [("ISV-001", 2024, "realisasi")]
    assert repo_nilai.semua_nilai_wilayah(session, TARAKAN) == []
