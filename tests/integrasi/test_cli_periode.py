"""`cli perbarui-periode-satuan`: idempoten, tidak menimpa admin, tidak menyentuh usulan."""

from __future__ import annotations

import json

import pytest

from backend.app.cli import perbarui_periode_satuan
from backend.app.models import Indikator, NilaiIndikator, Pengguna, Peran, StatusVerifikasi, UsulanNilai
from backend.app.repositories import nilai as repo_nilai


@pytest.fixture
def berkas_seed(tmp_path):
    berkas = tmp_path / "seed.json"
    berkas.write_text(
        json.dumps(
            {
                "indikator": [
                    {
                        "id_indikator": "IUP-028",
                        "satuan": "Persen (%)",
                        "periodisitas": "SEMESTERAN",
                        "bulan_rilis": [2, 8],
                    },
                    {
                        "id_indikator": "ISV-001",
                        "satuan": "Juta Rupiah",
                        "periodisitas": "TAHUNAN",
                        "bulan_rilis": None,
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    return berkas


@pytest.fixture
def data_lama(session):
    session.add_all(
        [
            Indikator(id_indikator="IUP-028", kategori="IUP", nomor=28, nama_indikator="TPT"),
            Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="PDRB", satuan="Rp Admin"),
        ]
    )
    session.flush()
    for tahun, teks in ((2023, "4.10;4.01;9"), (2024, "4.01;3.9"), (2025, "3.9;3.85")):
        repo_nilai.upsert(
            session, id_indikator="IUP-028", wilayah_kode="65", tahun=tahun, jenis="realisasi", nilai_teks=teks
        )
    session.flush()


def _tpt(session, tahun):
    return (
        session.query(NilaiIndikator)
        .filter_by(id_indikator="IUP-028", tahun=tahun)
        .order_by(NilaiIndikator.periode.nullsfirst())
        .all()
    )


def test_mengisi_atribut_kosong_tanpa_menimpa_admin(session, berkas_seed, data_lama):
    hasil = perbarui_periode_satuan(session, berkas_seed)

    tpt = session.get(Indikator, "IUP-028")
    assert (tpt.satuan, tpt.periodisitas, tpt.bulan_rilis) == ("Persen (%)", "SEMESTERAN", [2, 8])
    assert session.get(Indikator, "ISV-001").satuan == "Rp Admin"
    assert hasil.atribut_diisi == 4  # tiga kolom IUP-028 + periodisitas ISV-001


def test_memecah_teks_multi_rilis_dan_melaporkan_yang_tidak_cocok(session, berkas_seed, data_lama):
    hasil = perbarui_periode_satuan(session, berkas_seed)

    assert [(b.periode, b.nilai) for b in _tpt(session, 2025)] == [(1, 3.9), (2, 3.85)]
    assert [(b.periode, b.nilai) for b in _tpt(session, 2024)] == [(1, 4.01), (2, 3.9)]
    # Tiga angka untuk dua semester: dibiarkan, tidak ditebak.
    assert [(b.periode, b.nilai_teks) for b in _tpt(session, 2023)] == [(None, "4.10;4.01;9")]
    assert hasil.nilai_dipecah == 2
    assert len(hasil.tidak_cocok) == 1 and "2023" in hasil.tidak_cocok[0]


def test_menjalankan_ulang_tidak_mengubah_apa_pun(session, berkas_seed, data_lama):
    perbarui_periode_satuan(session, berkas_seed)
    kedua = perbarui_periode_satuan(session, berkas_seed)
    assert (kedua.atribut_diisi, kedua.nilai_dipecah) == (0, 0)
    assert len(_tpt(session, 2025)) == 2


def test_bulan_rilis_yang_dikosongkan_admin_tidak_diisi_ulang(session, berkas_seed, data_lama):
    """periodisitas sudah ada (admin sudah mengosongkan bulan_rilis) -> tidak diisi ulang, tidak dihitung."""
    indikator = session.get(Indikator, "IUP-028")
    indikator.periodisitas = "SEMESTERAN"
    indikator.bulan_rilis = None
    session.flush()

    hasil = perbarui_periode_satuan(session, berkas_seed)

    tpt = session.get(Indikator, "IUP-028")
    assert tpt.periodisitas == "SEMESTERAN"
    assert tpt.bulan_rilis is None
    assert hasil.atribut_diisi == 2  # satuan IUP-028 + periodisitas ISV-001; bulan_rilis tidak dihitung


def test_rilis_hasil_verifikasi_tidak_ditimpa(session, berkas_seed, data_lama):
    operator = Pengguna(
        username="op.uji", nama="Operator Uji", password_hash="x", peran=Peran.OPERATOR, wilayah_kode="65"
    )
    session.add(operator)
    session.flush()
    usulan = UsulanNilai(
        id_indikator="IUP-028",
        wilayah_kode="65",
        tahun=2025,
        jenis="realisasi",
        periode=2,
        nilai=3.8,
        sumber="BRS",
        pengusul_id=operator.id,
        status=StatusVerifikasi.DISETUJUI,
    )
    session.add(usulan)
    session.flush()
    repo_nilai.upsert(
        session,
        id_indikator="IUP-028",
        wilayah_kode="65",
        tahun=2025,
        jenis="realisasi",
        periode=2,
        nilai=3.8,
        usulan_id=usulan.id,
    )
    session.flush()

    perbarui_periode_satuan(session, berkas_seed)

    assert [(b.periode, b.nilai, b.usulan_id) for b in _tpt(session, 2025)] == [(1, 3.9, None), (2, 3.8, usulan.id)]
