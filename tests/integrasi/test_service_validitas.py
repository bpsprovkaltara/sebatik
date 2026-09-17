"""Tes integrasi muatan validitas: kolom Update menyebut waktu dan pembarunya.

Nilai yang dimuat admin (basis data master) tidak lewat alur usulan, sehingga
tidak punya `usulan_id` maupun `diverifikasi_pada`. Sebelumnya baris seperti itu
tampil "Belum ada pembaruan" walau nilainya ada; tes ini mengunci janji bahwa
tanggal dan pembarunya tetap terisi.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from sqlalchemy import insert

from backend.app.models import (
    Indikator,
    JenisNilai,
    NilaiIndikator,
    Pengguna,
    Peran,
    StatusVerifikasi,
)
from backend.app.repositories import nilai as repo_nilai
from backend.app.repositories import tata_kelola as repo_tata_kelola
from backend.app.repositories import wilayah as repo_wilayah
from backend.app.services import validitas as layanan_validitas

PROVINSI = "65"


def _indikator(session, id_indikator: str = "ISV-001") -> Indikator:
    item = Indikator(
        id_indikator=id_indikator,
        kategori="ISV",
        nomor=1,
        nama_indikator="PDRB per Kapita",
        is_proxy=False,
        arah_baik_terverifikasi=False,
        status_verifikasi=StatusVerifikasi.DISETUJUI,
    )
    session.add(item)
    session.flush()
    return item


def _pengguna(session, username: str, peran: str, wilayah_kode: str) -> Pengguna:
    pengguna = Pengguna(
        username=username,
        nama=username,
        password_hash="x",
        peran=peran,
        wilayah_kode=wilayah_kode,
    )
    session.add(pengguna)
    session.flush()
    return pengguna


def _baris_pertama(session) -> dict:
    wilayah = repo_wilayah.ambil_aktif(session, PROVINSI)
    muatan = layanan_validitas.susun(session, wilayah, q=None, page=1, page_size=50, peran=None, pengguna_id=None)
    return muatan["data"][0]


def _polos(waktu: datetime) -> datetime:
    """SQLite menyimpan DateTime tanpa zona; bandingkan setelah zona dibuang."""
    return waktu.replace(tzinfo=None)


def test_nilai_master_tanpa_verifikasi_tetap_menyebut_pembaru_dan_tanggal(session):
    _indikator(session)
    session.execute(
        insert(NilaiIndikator),
        [
            {
                "id_indikator": "ISV-001",
                "wilayah_kode": PROVINSI,
                "tahun": 2024,
                "jenis": JenisNilai.REALISASI,
                "nilai": 42.5,
            }
        ],
    )
    session.flush()

    baris = _baris_pertama(session)

    assert baris["terverifikasi_pada"] is None
    assert baris["update_oleh"] == "Admin Provinsi"
    assert baris["diperbarui_pada"] is not None
    assert "Admin Provinsi" in baris["update"]
    assert baris["update"] != "Belum ada pembaruan"


def test_pembaruan_terakhir_memakai_baris_paling_akhir(session):
    _indikator(session)
    awal = datetime(2026, 1, 5, 9, 0, tzinfo=UTC)
    akhir = awal + timedelta(days=30)
    session.execute(
        insert(NilaiIndikator),
        [
            {
                "id_indikator": "ISV-001",
                "wilayah_kode": PROVINSI,
                "tahun": 2023,
                "jenis": JenisNilai.REALISASI,
                "nilai": 40.0,
                "diperbarui_pada": awal,
            },
            {
                "id_indikator": "ISV-001",
                "wilayah_kode": PROVINSI,
                "tahun": 2024,
                "jenis": JenisNilai.REALISASI,
                "nilai": 42.5,
                "diperbarui_pada": akhir,
            },
        ],
    )
    session.flush()

    assert _baris_pertama(session)["diperbarui_pada"] == _polos(akhir)


def test_nilai_dari_usulan_menyebut_operator_pengusul(session):
    _indikator(session)
    operator = _pengguna(session, "operator.65.1", Peran.OPERATOR, PROVINSI)
    usulan = repo_tata_kelola.buat_usulan(
        session,
        id_indikator="ISV-001",
        wilayah_kode=PROVINSI,
        tahun=2024,
        jenis=JenisNilai.REALISASI,
        nilai=42.5,
        sumber="Sakernas",
        pengusul_id=operator.id,
        status=StatusVerifikasi.MENUNGGU,
    )
    waktu = datetime(2026, 3, 1, 8, 0, tzinfo=UTC)
    repo_nilai.upsert(
        session,
        id_indikator="ISV-001",
        wilayah_kode=PROVINSI,
        tahun=2024,
        jenis=JenisNilai.REALISASI,
        nilai=42.5,
        usulan_id=usulan.id,
        diverifikasi_pada=waktu,
    )
    session.flush()

    baris = _baris_pertama(session)

    assert baris["update_oleh"] == "operator.65.1"
    assert baris["diperbarui_pada"] == _polos(waktu)


def test_indikator_tanpa_nilai_tetap_belum_ada_pembaruan(session):
    _indikator(session)

    baris = _baris_pertama(session)

    assert baris["update"] == "Belum ada pembaruan"
    assert baris["update_oleh"] is None
    assert baris["diperbarui_pada"] is None
