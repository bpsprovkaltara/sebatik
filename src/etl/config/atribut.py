"""Atribut indikator yang tidak tertulis di workbook master: satuan dan periodisitas.

Satu-satunya sumber untuk ekspor seed, unggahan workbook admin, dan
`src.etl.units.indicator_unit`. Menggantikan daftar posisional lama di
`units.py` yang bergeser diam-diam begitu ada ID baru.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import yaml

BERKAS_ATRIBUT = Path(__file__).resolve().parent / "atribut_indikator.yaml"


class AtributTidakValid(ValueError):
    """Berkas atribut melanggar aturan periodisitas atau bulan rilis."""


@dataclass(frozen=True)
class AtributIndikator:
    satuan: str | None
    periodisitas: str
    bulan_rilis: tuple[int, ...] | None
    jumlah_periode: int


@lru_cache(maxsize=1)
def atribut_indikator(berkas: Path = BERKAS_ATRIBUT) -> dict[str, AtributIndikator]:
    """Atribut per ID indikator, divalidasi dengan aturan yang sama seperti admin CRUD.

    Impor backend sengaja di dalam fungsi, mengikuti pola `src/etl/database.py`:
    modul ETL tetap dapat diimpor tanpa menyeret model ORM.
    """
    from backend.app.models import JUMLAH_PERIODE
    from backend.app.services.periode import periksa_atribut_periode, periodisitas_dari

    mentah = yaml.safe_load(berkas.read_text(encoding="utf-8")) or {}
    hasil: dict[str, AtributIndikator] = {}
    for iid, isi in mentah.items():
        isi = isi or {}
        periodisitas = isi.get("periodisitas") or "TAHUNAN"
        bulan = tuple(isi["bulan_rilis"]) if isi.get("bulan_rilis") else None
        penolakan = periksa_atribut_periode(periodisitas=periodisitas, bulan_rilis=bulan)
        if penolakan:
            raise AtributTidakValid(f"{iid}: {penolakan.pesan}")
        jenis = periodisitas_dari(periodisitas)
        hasil[str(iid)] = AtributIndikator(
            satuan=isi.get("satuan"),
            periodisitas=jenis.value,
            bulan_rilis=bulan,
            jumlah_periode=JUMLAH_PERIODE[jenis],
        )
    return hasil
