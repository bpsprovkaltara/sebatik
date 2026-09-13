"""Katalog kasus batas dan penanda `kasus` pada tes harus cocok.

Tanpa ikatan ini katalog membusuk: kasus baru ditulis di dokumen tanpa tes,
atau tes menandai ID yang sudah dihapus dari katalog.
"""

from __future__ import annotations

import re
from pathlib import Path

AKAR = Path(__file__).resolve().parents[2]
KATALOG = AKAR / "docs" / "pengujian" / "katalog-kasus-batas.md"
POLA_BARIS_KATALOG = re.compile(r"^\| (KB-\d{2}) \|", re.MULTILINE)
POLA_PENANDA = re.compile(r"mark\.kasus\(([^)]*)\)")
POLA_ID = re.compile(r"KB-\d{2}")


def _id_katalog() -> set[str]:
    return set(POLA_BARIS_KATALOG.findall(KATALOG.read_text(encoding="utf-8")))


def _id_penanda() -> dict[str, list[str]]:
    """ID kasus -> berkas tes yang menandainya."""
    hasil: dict[str, list[str]] = {}
    for berkas in sorted((AKAR / "tests").rglob("test_*.py")):
        for argumen in POLA_PENANDA.findall(berkas.read_text(encoding="utf-8")):
            for id_kasus in POLA_ID.findall(argumen):
                hasil.setdefault(id_kasus, []).append(str(berkas.relative_to(AKAR)))
    return hasil


def test_katalog_memuat_49_kasus():
    assert len(_id_katalog()) == 49


def test_setiap_penanda_ada_di_katalog():
    asing = sorted(set(_id_penanda()) - _id_katalog())
    assert not asing, f"penanda tanpa baris katalog: {asing}"


def test_setiap_kasus_katalog_punya_tes():
    tanpa_tes = sorted(_id_katalog() - set(_id_penanda()))
    assert not tanpa_tes, f"kasus katalog tanpa tes ber-penanda: {tanpa_tes}"
