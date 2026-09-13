"""Pembuat berkas uji yang dipakai bersama tests/api, tests/skenario, dan tests/e2e.

Bentuk workbook uji hanya didefinisikan di sini supaya perubahan tata letak
`workbook.yaml` cukup diikuti di satu tempat.
"""

from __future__ import annotations

import io

from openpyxl import Workbook

MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
PDF_MINI = b"%PDF-1.1\n%"
PNG_MINI = b"\x89PNG\r\n\x1a\n"

HEADER_MASTER = [
    "ID Indikator",
    "Kategori",
    "Kelompok / Pilar",
    "Arah Pembangunan",
    "Kode Indikator",
    "Nama Indikator (RPJPD Provinsi / dipakai Kaltara)",
    "Indikator Proxy?",
    "Definisi (RPJPD Provinsi)",
    "Rumus Perhitungan (RPJPD Provinsi)",
    "Interpretasi (RPJPD Provinsi)",
    "Sumber Data (RPJPD Provinsi)",
    "Frekuensi (RPJPD Provinsi)",
    "Status Metadata",
    "Perangkat Daerah Pengampu (Kaltara)",
    "Ketersediaan Data",
    "Periode Data",
    "Tahun Data Terakhir",
]
HEADER_NILAI = [
    "ID Indikator",
    "Kategori",
    "Kelompok / Pilar",
    "Kode Indikator",
    "Nama Indikator (Kaltara)",
    "Jenis Nilai",
    "Tahun",
    "Nilai (Angka)",
    "Nilai (Teks Asli)",
    "Satuan/Catatan",
]


def id_uji(nomor: int) -> str:
    """10 ISV lalu 76 IUP — `validasi_dataset` mewajibkan tepat 86 ID."""
    return f"ISV-{nomor:03d}" if nomor <= 10 else f"IUP-{nomor - 10:03d}"


def workbook_master(jumlah: int = 86, nilai: list[list] | None = None) -> bytes:
    """Workbook master sintetis; `nilai` = baris sheet 'Data Target-Realisasi' (lihat HEADER_NILAI)."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Basis Data Indikator"
    ws.append(HEADER_MASTER)
    for nomor in range(1, jumlah + 1):
        iid = id_uji(nomor)
        ws.append(
            [
                iid,
                iid.split("-")[0],
                "Kelompok",
                "Arah",
                str(nomor),
                f"Indikator {iid}",
                "Tidak",
                "Definisi",
                "Rumus",
                "Interpretasi",
                "BPS",
                "Tahunan",
                "Lengkap",
                "BPS",
                "Tersedia",
                "Tahunan",
                2025,
            ]
        )
    ws2 = wb.create_sheet("Data Target-Realisasi")
    ws2.append(HEADER_NILAI)
    for baris in nilai or []:
        ws2.append(baris)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def workbook_pemenuhan(wilayah: str = "6501", nilai_2024: float | str | None = 209.057) -> bytes:
    """Berkas Pemenuhan Data kotor ala aslinya: desimal koma, spasi buntut, sel kosong.

    ISV-001 membawa realisasi 2024 (`nilai_2024`) dan 2025, target 2025 dan 2045;
    ISV-002 hanya menyatakan ketersediaan.
    """
    wb = Workbook()
    ws = wb.active
    ws.title = wilayah
    ws.append(
        ["ID Indikator", "Nama Indikator", "Ketersediaan Data", "Sumber Data", "Realisasi"]
        + [None] * 4
        + ["Target"]
        + [None] * 5
    )
    ws.append([None, None, None, None, 2021, 2022, 2023, 2024, 2025, 2025, 2026, 2027, 2028, 2029, "Target 2045"])
    ws.append(
        ["ISV-001", "PDRB per Kapita", "Tersedia", "BPS", None, None, None, nilai_2024, "96,5", " 334,38 "]
        + [None] * 4
        + [400.0]
    )
    ws.append(["ISV-002", "Tingkat kemiskinan", "Tidak Tersedia", None] + [None] * 11)
    buffer = io.BytesIO()
    wb.save(buffer)
    wb.close()
    return buffer.getvalue()


def bukti_pdf(nama: str = "bukti.pdf") -> tuple[str, bytes, str]:
    return (nama, PDF_MINI, "application/pdf")
