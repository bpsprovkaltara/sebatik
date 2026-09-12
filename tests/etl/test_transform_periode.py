"""Pemecah sel multi-rilis dipakai tiga jalur: seed, unggahan, dan CLI."""

from __future__ import annotations

from src.etl.transform.periode import baris_nilai_berkala, pecah_nilai_berkala


def test_pecah_titik_koma_menjadi_angka_per_periode():
    assert pecah_nilai_berkala("3.9;3.85", 2) == [3.9, 3.85]
    assert pecah_nilai_berkala("7,1; 7,4", 2) == [7.1, 7.4]


def test_jumlah_tidak_cocok_dibiarkan():
    assert pecah_nilai_berkala("4.10;4.01;9", 2) is None
    assert pecah_nilai_berkala("3.9;3.85", 4) is None


def test_bukan_multi_rilis_dibiarkan():
    assert pecah_nilai_berkala("11,92 - 12,67", 2) is None
    assert pecah_nilai_berkala("Tinggi", 2) is None
    assert pecah_nilai_berkala(None, 2) is None
    assert pecah_nilai_berkala("3.9;3.85", 0) is None


def test_baris_nilai_berkala_mewarisi_kolom_dasar():
    dasar = {
        "id_indikator": "IUP-028",
        "tahun": 2025,
        "jenis": "realisasi",
        "periode": None,
        "nilai": None,
        "nilai_teks": "3.9;3.85",
        "satuan_catatan": "Nilai tidak tunggal",
        "sumber": "seed",
    }
    hasil = baris_nilai_berkala(dasar, 2)
    assert [(b["periode"], b["nilai"], b["nilai_teks"], b["satuan_catatan"]) for b in hasil] == [
        (1, 3.9, None, None),
        (2, 3.85, None, None),
    ]
    assert all(b["sumber"] == "seed" and b["tahun"] == 2025 for b in hasil)
    assert baris_nilai_berkala({**dasar, "nilai_teks": "3,9"}, 2) is None
