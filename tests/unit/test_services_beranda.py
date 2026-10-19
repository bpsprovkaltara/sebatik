"""Pemilihan tahun bawaan beranda saat pengunjung belum memilih tahun."""

from __future__ import annotations

from backend.app.services.beranda import pilih_tahun_bawaan


def _baris(*pasangan: tuple[int, int]) -> list[dict[str, object]]:
    return [{"tahun": tahun, "terisi": terisi} for tahun, terisi in pasangan]


def test_tahun_berjalan_yang_baru_terisi_sedikit_dilewati():
    # Satu nilai 2026 tidak boleh membuat beranda dibuka pada dasbor kosong.
    assert pilih_tahun_bawaan(_baris((2024, 41), (2025, 37), (2026, 1))) == 2025


def test_tahun_terakhir_dipilih_bila_terisinya_memadai():
    assert pilih_tahun_bawaan(_baris((2024, 41), (2025, 37), (2026, 21))) == 2026


def test_tanpa_satu_pun_isian_jatuh_ke_tahun_terakhir():
    assert pilih_tahun_bawaan(_baris((2024, 0), (2025, 0))) == 2025
