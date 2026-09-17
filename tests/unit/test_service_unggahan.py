"""Aturan penyusunan daftar perubahan pratinjau unggahan admin.

Diff admin harus melaporkan perubahan yang BENAR-BENAR diterapkan
(`pilih_perubahan`) dan penghapusan yang BENAR-BENAR terjadi
(`kunci_yang_dihapus`) — bukan setiap baris basis data yang kebetulan tidak
disebut berkas, sebab `muat_dataset` hanya meng-upsert kunci yang ada di
dataset.
"""

from __future__ import annotations

from backend.app.services.unggahan import kunci_yang_dihapus, pilih_perubahan

KUNCI = ("ISV-001", 2025, "realisasi", None)
PERIODIK_1 = ("IUP-028", 2025, "realisasi", 1)
PERIODIK_2 = ("IUP-028", 2025, "realisasi", 2)
TAHUNAN_TEKS = ("IUP-028", 2025, "realisasi", None)


def test_kunci_hanya_di_basis_data_tidak_dilaporkan():
    """Regresi: baris di luar berkas dulu tampil seolah berubah jadi kosong."""
    assert pilih_perubahan({KUNCI: 1.0}, {}, {}, set()) == []


def test_kunci_hanya_di_basis_data_yang_dihapus_dilaporkan():
    assert pilih_perubahan({TAHUNAN_TEKS: "3.9;3.85"}, {}, {}, {TAHUNAN_TEKS}) == [TAHUNAN_TEKS]


def test_kunci_hanya_di_berkas_dilaporkan():
    assert pilih_perubahan({}, {KUNCI: 5.0}, {}, set()) == [KUNCI]


def test_nilai_sama_tidak_dilaporkan():
    assert pilih_perubahan({KUNCI: 5.0}, {KUNCI: 5.0}, {}, set()) == []


def test_nilai_berbeda_dilaporkan():
    assert pilih_perubahan({KUNCI: 5.0}, {KUNCI: 6.0}, {}, set()) == [KUNCI]


def test_kunci_konflik_tidak_dilaporkan():
    konflik = {KUNCI: (5.0, 7)}
    assert pilih_perubahan({KUNCI: 5.0}, {KUNCI: 6.0}, konflik, set()) == []


def test_teks_tahunan_dihapus_bila_sebagian_rilis_periode_dimuat():
    nilai_baru = {PERIODIK_1: 3.9, PERIODIK_2: 3.85}
    teks_tahunan = {("IUP-028", 2025, "realisasi"): "3.9;3.85"}
    konflik = {PERIODIK_1: (999.0, 7)}
    assert kunci_yang_dihapus(nilai_baru, teks_tahunan, konflik) == {TAHUNAN_TEKS}


def test_teks_tahunan_tidak_dihapus_bila_semua_rilis_periode_konflik():
    nilai_baru = {PERIODIK_1: 3.9, PERIODIK_2: 3.85}
    teks_tahunan = {("IUP-028", 2025, "realisasi"): "3.9;3.85"}
    konflik = {PERIODIK_1: (999.0, 7), PERIODIK_2: (888.0, 7)}
    assert kunci_yang_dihapus(nilai_baru, teks_tahunan, konflik) == set()


def test_teks_tahunan_tidak_dihapus_tanpa_rilis_periode():
    teks_tahunan = {("IUP-028", 2025, "realisasi"): "3.9;3.85"}
    assert kunci_yang_dihapus({KUNCI: 5.0}, teks_tahunan, {}) == set()


def test_perubahan_terurut_tahunan_mendahului_periodik():
    """Kunci tahunan (periode None) mendahului rilis periode indikator yang sama."""
    nilai_baru = {PERIODIK_2: 2.0, TAHUNAN_TEKS: 1.0, PERIODIK_1: 1.0}
    assert pilih_perubahan({}, nilai_baru, {}, set()) == [TAHUNAN_TEKS, PERIODIK_1, PERIODIK_2]
