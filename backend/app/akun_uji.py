"""Akun uji seragam (TESTING.md §4 workspace): satu sumber untuk seed dev,
benih skenario, dan E2E. Sandi bukan rahasia; `cli seed-dev` menolak
berjalan di produksi.
"""

from __future__ import annotations

from dataclasses import dataclass

from .models import KODE_PROVINSI, Peran

TEST_PASSWORD = "Test1234!"


@dataclass(frozen=True)
class AkunUji:
    username: str
    nama: str
    peran: str
    wilayah_kode: str | None
    aktif: bool = True


AKUN_UJI: tuple[AkunUji, ...] = (
    AkunUji("admin", "Uji Admin", Peran.ADMIN, KODE_PROVINSI),
    AkunUji("verifikator", "Uji Verifikator", Peran.VERIFIKATOR, KODE_PROVINSI),
    AkunUji("operator", "Uji Operator", Peran.OPERATOR, "6501"),
    # Peran sama dengan `operator`, wilayah lain: bahan uji isolasi data.
    AkunUji("operator2", "Uji Operator 2", Peran.OPERATOR, "6502"),
    AkunUji("nonaktif", "Uji Nonaktif", Peran.OPERATOR, "6501", aktif=False),
    AkunUji("tanpaunit", "Uji Tanpa Unit", Peran.OPERATOR, None),
)
