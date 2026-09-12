"""Satuan baku indikator ISV-IUP, dibaca dari `config/atribut_indikator.yaml`.

``None`` berarti satuan belum ditetapkan. Label indeks tetap disimpan sebagai
metadata; cara menampilkannya diputuskan lapisan presentasi.
"""

from __future__ import annotations

from .config.atribut import atribut_indikator


def indicator_unit(indicator_id: str | None) -> str | None:
    raw = str(indicator_id or "").strip().upper()
    atribut = atribut_indikator()
    try:
        category, number = raw.split("-", 1)
        # Tabel ETL lama memakai urutan rapat dua digit (IUP-01..IUP-76),
        # sedangkan master beranda mempertahankan nomor sumber yang berlubang.
        if len(number) <= 2:
            urutan = sorted(kunci for kunci in atribut if kunci.startswith(f"{category}-"))
            posisi = int(number) - 1
            return atribut[urutan[posisi]].satuan if 0 <= posisi < len(urutan) else None
        key = f"{category}-{int(number):03d}"
    except (TypeError, ValueError):
        key = raw
    item = atribut.get(key)
    return item.satuan if item else None
