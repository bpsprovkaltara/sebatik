"""Pemecah sel nilai multi-rilis, mis. "3.9;3.85" menjadi dua baris periode.

Workbook master menulis rilis semester dalam satu sel tahunan. Tiga jalur —
ekspor seed, unggahan workbook admin, dan `cli perbarui-periode-satuan` —
memakai aturan di sini supaya hasil pecahannya selalu sama.
"""

from __future__ import annotations

import re
from typing import Any

ANGKA_UTUH = re.compile(r"-?\d+(?:[.,]\d+)?")


def pecah_nilai_berkala(teks: str | None, jumlah_periode: int) -> list[float] | None:
    """Angka per periode, atau None bila bentuknya tidak cocok.

    Jumlah angka wajib sama dengan jumlah periode indikator. Selain itu sel
    dibiarkan apa adanya dan pemanggil yang melaporkannya — menebak periode
    mana yang hilang lebih berbahaya daripada tidak memecah.
    """
    if not teks or jumlah_periode < 2 or ";" not in teks:
        return None
    bagian = [potong.strip() for potong in teks.split(";")]
    if len(bagian) != jumlah_periode or not all(ANGKA_UTUH.fullmatch(potong) for potong in bagian):
        return None
    return [float(potong.replace(",", ".")) for potong in bagian]


def baris_nilai_berkala(dasar: dict[str, Any], jumlah_periode: int) -> list[dict[str, Any]] | None:
    """Pecah satu baris nilai tahunan ber-teks multi-rilis menjadi baris per periode."""
    angka = pecah_nilai_berkala(dasar.get("nilai_teks"), jumlah_periode)
    if angka is None:
        return None
    return [
        {**dasar, "periode": urutan, "nilai": nilai, "nilai_teks": None, "satuan_catatan": None}
        for urutan, nilai in enumerate(angka, start=1)
    ]
