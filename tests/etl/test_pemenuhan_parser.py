"""Parser workbook 'Pemenuhan Data': data kotor dunia nyata harus dibersihkan."""

from __future__ import annotations

import io

import pytest
from openpyxl import Workbook

from src.etl.database import DatasetTidakValid
from src.etl.transform.pemenuhan import transformasi_pemenuhan


def _workbook(sheet_nama: str = "6501", baris_isv001: list | None = None) -> bytes:
    """Replika struktur berkas nyata: header 2 tingkat, kolom Realisasi/Target."""
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_nama
    ws.append(
        [
            "ID Indikator",
            "Nama Indikator",
            "Ketersediaan Data",
            "Sumber Data",
            "Realisasi",
            None,
            None,
            None,
            None,
            "Target",
            None,
            None,
            None,
            None,
            None,
        ]
    )
    ws.append([None, None, None, None, 2021, 2022, 2023, 2024, 2025, 2025, 2026, 2027, 2028, 2029, "Target 2045"])
    ws.append(["ISV-001", "PDRB per Kapita", "Tersedia", "BPS", *(baris_isv001 or [])])
    ws.append(["ISV-002", "Indeks Biru", "Tidak Tersedia", None] + [None] * 11)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def test_nilai_bersih_dibaca_lengkap():
    hasil = transformasi_pemenuhan(
        _workbook(baris_isv001=[154.01, 211.91, 218.442, 209.057, 215.362]), "6501", "uji.xlsx"
    )
    realisasi = {b["tahun"]: b["nilai"] for b in hasil["nilai"] if b["jenis"] == "realisasi"}
    assert realisasi == {2021: 154.01, 2022: 211.91, 2023: 218.442, 2024: 209.057, 2025: 215.362}
    assert hasil["nilai"][0]["sumber"] == "BPS"


def test_desimal_koma_dan_spasi_dinormalisasi():
    # '334,38 ' dengan spasi buntut dan koma desimal — persis sel nyata di sheet 6503.
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=["2,44", " 1,89 ", 1.93, "2.08", None]), "6501", "uji.xlsx")
    realisasi = {b["tahun"]: b["nilai"] for b in hasil["nilai"] if b["jenis"] == "realisasi"}
    assert realisasi == {2021: 2.44, 2022: 1.89, 2023: 1.93, 2024: 2.08}


def test_kolom_target_dibaca_dengan_jenis_target():
    baris = [None] * 5 + [334.38, "338,6", 342.81, 347.03, 351.25, 400.0]
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=baris), "6501", "uji.xlsx")
    target = {b["tahun"]: b["nilai"] for b in hasil["nilai"] if b["jenis"] == "target"}
    assert target == {2025: 334.38, 2026: 338.6, 2027: 342.81, 2028: 347.03, 2029: 351.25, 2045: 400.0}


def test_sel_kosong_tidak_menghasilkan_baris():
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=[None] * 11), "6501", "uji.xlsx")
    assert [b for b in hasil["nilai"] if b["id"] == "ISV-001"] == []


def test_ketersediaan_dinormalisasi_dan_sel_kosong_dilewati():
    hasil = transformasi_pemenuhan(_workbook(), "6501", "uji.xlsx")
    status = {b["id"]: b["status"] for b in hasil["ketersediaan"]}
    assert status == {"ISV-001": "TERSEDIA", "ISV-002": "TIDAK_TERSEDIA"}


def test_sheet_wilayah_lain_diabaikan():
    hasil = transformasi_pemenuhan(_workbook(sheet_nama="6502"), "6501", "uji.xlsx")
    assert hasil["nilai"] == []  # sheet 6501 tidak ada -> kosong, bukan galat
    assert hasil["ketersediaan"] == []


def test_sheet_wilayah_diminta_wajib_ada():
    with pytest.raises(DatasetTidakValid):
        transformasi_pemenuhan(_workbook(sheet_nama="wilayaku"), "6501", "uji.xlsx")


def test_sel_teks_aneh_ditolak_keras():
    with pytest.raises(DatasetTidakValid):
        transformasi_pemenuhan(_workbook(baris_isv001=["n/a"] + [None] * 4), "6501", "uji.xlsx")


def test_id_indikator_tak_berpola_ditolak():
    wb = Workbook()
    ws = wb.active
    ws.title = "6501"
    ws.append(["ID Indikator", "Nama Indikator", "Ketersediaan Data", "Sumber Data", "Realisasi"])
    ws.append([None, None, None, None, 2021])
    ws.append(["indikator satu", "PDRB", "Tersedia", "BPS", 1.0])
    buffer = io.BytesIO()
    wb.save(buffer)
    with pytest.raises(DatasetTidakValid, match="ID indikator"):
        transformasi_pemenuhan(buffer.getvalue(), "6501", "uji.xlsx")
