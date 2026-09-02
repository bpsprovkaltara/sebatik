"""Skema respons usulan massal operator (kontrak OpenAPI).

Bentuk `nilai_baru` dan `nilai_berubah` sengaja berbeda: baris baru tidak punya
nilai lama untuk dibandingkan, sedangkan baris berubah membawa nilai lama dan
asalnya supaya verifikator tahu ia sedang menimpa hasil verifikasi sebelumnya.
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class NilaiMassalBaru(BaseModel):
    id: str
    tahun: int
    jenis: str
    nilai: float | None = None


class NilaiMassalBerubah(BaseModel):
    id: str
    tahun: int
    jenis: str
    lama: float | None = None
    baru: float | None = None
    # "usulan#12" bila nilai lama lahir dari alur verifikasi satuan.
    asal: str | None = None


class KetersediaanMassal(BaseModel):
    id: str
    status: str
    sumber: str | None = None


class RingkasanMassal(BaseModel):
    baris: int
    nilai: int
    berubah: int
    ketersediaan: int


class DiffMassal(BaseModel):
    wilayah: str
    nilai_baru: list[NilaiMassalBaru]
    nilai_berubah: list[NilaiMassalBerubah]
    ketersediaan_baru: list[KetersediaanMassal]
    ringkasan: RingkasanMassal


class MassalDibuatResponse(BaseModel):
    id: int
    diff: DiffMassal


class RiwayatMassal(BaseModel):
    id: int
    wilayah_kode: str
    nama_file_asli: str
    status: str
    diunggah_pada: datetime | None = None
    diputus_pada: datetime | None = None
    jumlah_bukti: int = 0
    ringkasan: RingkasanMassal | None = None
    alasan_penolakan: str | None = None
    oleh: str | None = None


class DaftarMassalResponse(BaseModel):
    data: list[RiwayatMassal]


class DetailMassalResponse(BaseModel):
    id: int
    wilayah_kode: str
    nama_file_asli: str
    status: str
    alasan_penolakan: str | None = None
    diff: DiffMassal


class BuktiMassalItem(BaseModel):
    id: int
    nama_file: str
    mime_type: str | None = None
    ukuran: int
    diunggah_pada: datetime | None = None


class DaftarBuktiMassalResponse(BaseModel):
    data: list[BuktiMassalItem]
