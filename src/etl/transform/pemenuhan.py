"""Transformasi workbook 'Pemenuhan Data' kab/kota menjadi dataset nilai.

Berbeda dari pipeline master yang provinsi-sentris: berkas ini multi-sheet —
satu sheet per wilayah — dan hanya sheet milik pengunggah yang diproses. Peta
kolom, rentang tahun, dan pola nama sheet ada di `workbook.yaml` bagian
`pemenuhan`, bukan di sini.

Validasinya sengaja keras: sel yang tidak dapat dibaca dikembalikan sebagai
galat, bukan dilewati diam-diam. Operator lebih baik memperbaiki berkasnya
daripada menemukan angka hilang setelah verifikator menyetujui.
"""

from __future__ import annotations

import io
import math
import re
from typing import Any

from openpyxl import load_workbook

from ..config import GrupPemenuhan, KonfigurasiWorkbook, SumberPemenuhan, bawaan
from ..database import DatasetTidakValid

# Identitas indikator yang dipakai basis data: "ISV-001", "IUP-042".
_POLA_ID = re.compile(r"^[A-Z]{2,4}-\d{1,4}$")

# Kata kunci penanda ketidaktersediaan; sel ketersediaan diisi bebas oleh
# operator ("Tidak Tersedia", "belum tersedia", "TIDAK ADA").
_PENANDA_TIDAK = "tidak"


def _angka(sel: Any, konteks: str) -> float:
    """Terima angka Excel, teks '2,44', dan ' 334,38 '; tolak selain itu keras.

    `float()` menerima teks 'nan', 'inf', dan '1e309'; tak satu pun angka
    indikator, jadi ditolak seperti teks sampah lainnya.
    """
    if isinstance(sel, bool):
        raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}")
    if isinstance(sel, int | float):
        hasil = float(sel)
    else:
        teks = str(sel).strip().replace(",", ".")
        try:
            hasil = float(teks)
        except ValueError as exc:
            raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}") from exc
    if not math.isfinite(hasil):
        raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}")
    return hasil


def _kosong(sel: Any) -> bool:
    return sel is None or (isinstance(sel, str) and not sel.strip())


def _ketersediaan(sel: Any) -> str | None:
    """Teks bebas operator -> status baku; sel kosong berarti tidak menyatakan apa pun."""
    if _kosong(sel):
        return None
    return "TIDAK_TERSEDIA" if _PENANDA_TIDAK in str(sel).lower() else "TERSEDIA"


def _konfigurasi(konfigurasi: KonfigurasiWorkbook | None) -> SumberPemenuhan:
    konfig = (konfigurasi or bawaan()).pemenuhan
    if konfig is None:
        raise DatasetTidakValid("Konfigurasi workbook tidak memuat bagian 'pemenuhan'")
    return konfig


def _posisi_kolom(header: tuple[Any, ...]) -> dict[str, int]:
    """Label header baris pertama -> indeks kolomnya (kemunculan pertama menang)."""
    posisi: dict[str, int] = {}
    for indeks, judul in enumerate(header):
        if judul is not None and str(judul).strip():
            posisi.setdefault(str(judul).strip(), indeks)
    return posisi


def _sel(baris: tuple[Any, ...], indeks: int) -> Any:
    """Baris pendek berarti sel-sel di ujung kanan memang kosong."""
    return baris[indeks] if 0 <= indeks < len(baris) else None


def _nilai_grup(
    baris: tuple[Any, ...], grup: GrupPemenuhan, awal: int, id_indikator: str, sumber: str | None
) -> list[dict[str, Any]]:
    """Seluruh nilai satu grup kolom untuk satu baris indikator."""
    hasil = []
    kolom_tahun = [(awal + offset, tahun) for offset, tahun in enumerate(grup.tahun)]
    if grup.kolom_akhir_label and grup.tahun_kolom_label is not None:
        kolom_tahun.append((awal + len(grup.tahun), grup.tahun_kolom_label))
    for kolom, tahun in kolom_tahun:
        sel = _sel(baris, kolom)
        if _kosong(sel):
            continue
        hasil.append(
            {
                "id": id_indikator,
                "tahun": int(tahun),
                "jenis": grup.jenis,
                "nilai": _angka(sel, f"{id_indikator} {grup.jenis} {tahun}"),
                "sumber": sumber,
            }
        )
    return hasil


def transformasi_pemenuhan(
    isi: bytes,
    wilayah_kode: str,
    nama_asli: str,
    konfigurasi: KonfigurasiWorkbook | None = None,
) -> dict[str, Any]:
    """Baca sheet milik `wilayah_kode` menjadi dataset nilai + ketersediaan.

    Sheet bernama kode wilayah lain diabaikan (berkas template yang sama dipakai
    lima wilayah), tetapi berkas tanpa satu pun sheet berkode wilayah berarti
    berkas yang keliru dan ditolak.
    """
    konfig = _konfigurasi(konfigurasi)
    pola_wilayah = re.compile(konfig.pola_sheet_wilayah)
    wb = load_workbook(io.BytesIO(isi), read_only=True, data_only=True)
    try:
        if wilayah_kode not in wb.sheetnames:
            if any(pola_wilayah.match(str(nama).strip()) for nama in wb.sheetnames):
                return {"nilai": [], "ketersediaan": []}
            raise DatasetTidakValid(
                f"Sheet '{wilayah_kode}' tidak ditemukan di {nama_asli}; berkas harus memuat sheet bernama kode wilayah"
            )
        semua_baris = [tuple(baris) for baris in wb[wilayah_kode].iter_rows(values_only=True)]
    finally:
        wb.close()

    nomor_header = konfig.baris_header[0]
    if len(semua_baris) < nomor_header:
        raise DatasetTidakValid(f"Sheet '{wilayah_kode}' pada {nama_asli} tidak memiliki baris header")
    posisi_label = _posisi_kolom(semua_baris[nomor_header - 1])
    posisi = {nama: posisi_label[label] for nama, label in konfig.kolom.items() if label in posisi_label}
    if "id_indikator" not in posisi:
        raise DatasetTidakValid(f"Kolom '{konfig.kolom['id_indikator']}' tidak ditemukan pada sheet '{wilayah_kode}'")
    grup_terpakai = [(grup, posisi_label[grup.label]) for grup in konfig.grup if grup.label in posisi_label]

    hasil: dict[str, Any] = {"nilai": [], "ketersediaan": []}
    for nomor, baris in enumerate(semua_baris[konfig.baris.awal - 1 :], start=konfig.baris.awal):
        sel_id = _sel(baris, posisi["id_indikator"])
        if _kosong(sel_id):
            continue
        id_indikator = str(sel_id).strip().upper()
        if not _POLA_ID.match(id_indikator):
            raise DatasetTidakValid(f"ID indikator tidak dikenali di baris {nomor}: {str(sel_id).strip()!r}")

        sel_sumber = _sel(baris, posisi["sumber"]) if "sumber" in posisi else None
        sumber = None if _kosong(sel_sumber) else str(sel_sumber).strip()

        for grup, awal in grup_terpakai:
            hasil["nilai"].extend(_nilai_grup(baris, grup, awal, id_indikator, sumber))

        status = _ketersediaan(_sel(baris, posisi["ketersediaan"]) if "ketersediaan" in posisi else None)
        if status is not None:
            hasil["ketersediaan"].append({"id": id_indikator, "status": status, "sumber": sumber})
    return hasil
