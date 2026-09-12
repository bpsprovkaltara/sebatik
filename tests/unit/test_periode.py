"""Aturan periode rilis: label satu-bentuk, pilihan formulir, validasi."""

from __future__ import annotations

import pytest

from backend.app.models import Indikator, JenisNilai, NilaiIndikator, Periodisitas
from backend.app.services import Penolakan
from backend.app.services import periode as svc


@pytest.mark.parametrize(
    ("periodisitas", "bulan", "urutan", "tahun", "harapan"),
    [
        (None, None, None, 2025, "2025"),
        ("TAHUNAN", None, None, 2025, "2025"),
        ("TAHUNAN", [8], None, 2025, "Agustus 2025"),
        ("SEMESTERAN", [3, 9], 1, 2025, "Maret 2025"),
        ("SEMESTERAN", [2, 8], 2, 2025, "Agustus 2025"),
        ("SEMESTERAN", None, 1, 2025, "Semester 1 2025"),
        ("TRIWULANAN", None, 3, 2025, "Triwulan III 2025"),
        ("TRIWULANAN", [3, 6, 9, 12], 2, 2025, "Juni 2025"),
        ("BULANAN", None, 8, 2025, "Agustus 2025"),
        ("SEMESTERAN", [3, 9], None, 2025, "Tahun 2025 (rilis tidak tercatat)"),
        ("BULANAN", None, None, 2024, "Tahun 2024 (rilis tidak tercatat)"),
    ],
)
def test_label_memakai_satu_bentuk(periodisitas, bulan, urutan, tahun, harapan):
    assert svc.label(periodisitas=periodisitas, bulan_rilis=bulan, periode=urutan, tahun=tahun) == harapan


def test_label_tidak_pernah_menggabungkan_urutan_dan_bulan():
    teks = svc.label(periodisitas="SEMESTERAN", bulan_rilis=[3, 9], periode=1, tahun=2025)
    assert "Semester" not in teks


def test_periodisitas_kosong_diperlakukan_tahunan():
    assert svc.periodisitas_dari(None) is Periodisitas.TAHUNAN
    assert svc.periodisitas_dari("") is Periodisitas.TAHUNAN


def test_pilihan_periode_mengikuti_periodisitas():
    assert svc.pilihan_periode(periodisitas="SEMESTERAN", bulan_rilis=[3, 9]) == [(1, "Maret"), (2, "September")]
    assert svc.pilihan_periode(periodisitas="SEMESTERAN", bulan_rilis=None) == [(1, "Semester 1"), (2, "Semester 2")]
    assert [nama for _, nama in svc.pilihan_periode(periodisitas="TRIWULANAN", bulan_rilis=None)] == [
        "Triwulan I",
        "Triwulan II",
        "Triwulan III",
        "Triwulan IV",
    ]
    assert len(svc.pilihan_periode(periodisitas="BULANAN", bulan_rilis=None)) == 12
    assert svc.pilihan_periode(periodisitas="TAHUNAN", bulan_rilis=[8]) == []
    assert svc.pilihan_periode(periodisitas=None, bulan_rilis=None) == []


def _periksa(**ubah):
    baku = {
        "nama_indikator": "Tingkat kemiskinan",
        "periodisitas": "SEMESTERAN",
        "bulan_rilis": [3, 9],
        "jenis": JenisNilai.REALISASI,
        "periode": 1,
    }
    return svc.periksa_periode(**{**baku, **ubah})


def test_periksa_periode_menerima_realisasi_berkala_yang_sah():
    assert _periksa() is None
    assert _periksa(periode=2) is None


def test_periksa_periode_menolak_realisasi_berkala_tanpa_periode():
    penolakan = _periksa(periode=None)
    assert isinstance(penolakan, Penolakan)
    assert penolakan.kode == 422
    assert "Maret atau September" in penolakan.pesan


def test_periksa_periode_menolak_urutan_di_luar_rentang():
    assert _periksa(periode=3).kode == 422


def test_periksa_periode_target_selalu_tahunan():
    assert _periksa(jenis=JenisNilai.TARGET, periode=None) is None
    assert _periksa(jenis=JenisNilai.TARGET, periode=1).kode == 422


def test_periksa_periode_indikator_tahunan_menolak_periode():
    assert _periksa(periodisitas="TAHUNAN", bulan_rilis=None, periode=None) is None
    assert _periksa(periodisitas=None, bulan_rilis=None, periode=2).kode == 422


@pytest.mark.parametrize(
    ("periodisitas", "bulan", "sah"),
    [
        ("SEMESTERAN", [3, 9], True),
        ("SEMESTERAN", None, True),
        ("SEMESTERAN", [3], False),
        ("SEMESTERAN", [9, 3], False),
        ("TRIWULANAN", [3, 6, 9, 12], True),
        ("TRIWULANAN", [3, 6], False),
        ("TAHUNAN", [8], True),
        ("TAHUNAN", [2, 8], False),
        ("BULANAN", [1], False),
        ("SEMESTERAN", [0, 13], False),
        ("HARIAN", None, False),
        (None, None, True),
    ],
)
def test_periksa_atribut_periode(periodisitas, bulan, sah):
    assert (svc.periksa_atribut_periode(periodisitas=periodisitas, bulan_rilis=bulan) is None) is sah


def test_baca_bulan_rilis_dari_isian_form():
    assert svc.baca_bulan_rilis("3,9") == [3, 9]
    assert svc.baca_bulan_rilis(" 2, 8 ") == [2, 8]
    assert svc.baca_bulan_rilis("") is None
    assert svc.baca_bulan_rilis(None) is None
    assert isinstance(svc.baca_bulan_rilis("Maret"), Penolakan)


def _tpt() -> Indikator:
    return Indikator(
        id_indikator="IUP-028", kategori="IUP", nama_indikator="TPT", periodisitas="SEMESTERAN", bulan_rilis=[2, 8]
    )


def test_label_baris_memakai_bulan_rilis_indikator():
    baris = NilaiIndikator(id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis="realisasi", periode=2)
    assert svc.label_baris(_tpt(), baris) == "Agustus 2025"


def test_label_baris_pengisi_celah_memakai_tahun_asal():
    """Nilai 2023 yang dipinjam untuk mengisi 2025 tidak boleh berlabel 2025."""
    baris = NilaiIndikator(id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis="realisasi", periode=2)
    baris.jadikan_pengisi(2023)
    assert baris.tahun == 2025
    assert svc.label_baris(_tpt(), baris) == "Agustus 2023"


def test_label_baris_target_selalu_tahunan():
    """Target semesteran tetap berlabel tahun polos: target dilaporkan tahunan
    walau indikatornya periodik, jadi tidak boleh diberi label "rilis tidak
    tercatat" seperti realisasi periodik tanpa periode."""
    baris = NilaiIndikator(id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis=JenisNilai.TARGET, periode=None)
    assert svc.label_baris(_tpt(), baris) == "2025"


def test_atribut_periode_indikator_berkala():
    """Satu bentuk dipakai baik oleh katalog maupun detail — lihat services/explorer.py & capaian.py."""
    assert svc.atribut_periode(_tpt()) == {
        "periodisitas": "SEMESTERAN",
        "bulan_rilis": [2, 8],
        "pilihan_periode": [
            {"periode": 1, "label": "Februari"},
            {"periode": 2, "label": "Agustus"},
        ],
    }


def test_atribut_periode_indikator_tahunan():
    tahunan = Indikator(
        id_indikator="ISV-001", kategori="ISV", nama_indikator="Contoh", periodisitas=None, bulan_rilis=None
    )
    assert svc.atribut_periode(tahunan) == {
        "periodisitas": None,
        "bulan_rilis": None,
        "pilihan_periode": [],
    }


def _nilai(tahun, periode, angka=1.0, jenis="realisasi"):
    return NilaiIndikator(
        id_indikator="IUP-028", wilayah_kode="65", tahun=tahun, jenis=jenis, periode=periode, nilai=angka
    )


def test_pembanding_adalah_periode_sama_tahun_lalu():
    semua = [_nilai(2024, 1, 4.01), _nilai(2024, 2, 3.9), _nilai(2025, 1, 3.9), _nilai(2025, 2, 3.85)]
    assert svc.cari_pembanding(semua, semua[3]) is semua[1]
    assert svc.cari_pembanding(semua, semua[2]) is semua[0]


def test_pembanding_tidak_lintas_bentuk():
    """Rilis Agustus tidak dibandingkan dengan angka tahunan tahun lalu."""
    semua = [_nilai(2024, None, 4.0), _nilai(2025, 2, 3.85)]
    assert svc.cari_pembanding(semua, semua[1]) is None
    tahunan = [_nilai(2024, None, 4.0), _nilai(2025, None, 3.9)]
    assert svc.cari_pembanding(tahunan, tahunan[1]) is tahunan[0]


def test_label_pembanding_menyebut_periode_yang_diharapkan():
    assert svc.label_pembanding(_tpt(), _nilai(2025, 2)) == "Agustus 2024"
