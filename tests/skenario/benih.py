"""Benih dunia skenario.

Sekecil mungkin, tetapi setiap kasus di katalog punya bahannya: indikator
tahunan dan semesteran, satu indikator belum terverifikasi, satu indikator
tanpa nilai untuk diuji hapus, satu wilayah nonaktif, dan akun untuk setiap
peran — termasuk operator provinsi yang memang dibuat `cli seed`.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from backend.app.akun_uji import AKUN_UJI, TEST_PASSWORD
from backend.app.models import (
    Indikator,
    JenisNilai,
    MetadataIndikator,
    NilaiIndikator,
    Pengguna,
    Peran,
    StatusVerifikasi,
    Wilayah,
)
from backend.app.security import hash_password

PROVINSI = "65"
BULUNGAN = "6501"
MALINAU = "6502"
# Dinonaktifkan di benih: bahan KB-05 (penempatan di wilayah nonaktif).
NUNUKAN = "6503"

SANDI = TEST_PASSWORD
SANDI_AWAL = "Sandi-Awal-Operator-2026!"
SANDI_RESET = "Sandi-Reset-Admin-2026!"

# Akun seragam (backend/app/akun_uji.py) ditambah dua akun khusus skenario.
AKUN: dict[str, tuple[str, str | None, bool]] = {
    **{akun.username: (akun.peran, akun.wilayah_kode, akun.aktif) for akun in AKUN_UJI},
    "admin2": (Peran.ADMIN, PROVINSI, True),
    "operator.65": (Peran.OPERATOR, PROVINSI, True),
}

# Nilai wilayah dari master (tanpa usulan_id): pembanding KB-36, KB-46, KB-49.
NILAI_BULUNGAN_2024 = 90.0


def _indikator(id_indikator: str, nama: str, sekarang: datetime, **ubah: Any) -> Indikator:
    kategori, nomor = id_indikator.split("-")
    baku: dict[str, Any] = {
        "kategori": kategori,
        "nomor": int(nomor),
        "kode_indikator": nomor.lstrip("0") or "0",
        "nama_indikator": nama,
        "kelompok": "Transformasi Ekonomi",
        "arah_pembangunan": "Peningkatan produktivitas",
        "sasaran_visi": "1",
        "misi_agenda": "2",
        "arah_ie": "IE3",
        "indikator_induk": "4",
        "satuan": "Persen (%)",
        "opd_pengampu": "BPS",
        "tim_pjk": "Neraca",
        "status_metadata": "LENGKAP",
        "tahun_terakhir": 2025,
        "is_proxy": False,
        "arah_baik": "NAIK",
        "arah_baik_terverifikasi": True,
        "status_verifikasi": StatusVerifikasi.DISETUJUI,
        "diverifikasi_pada": sekarang,
    }
    return Indikator(id_indikator=id_indikator, **{**baku, **ubah})


def isi_benih(sesi: Session) -> None:
    sekarang = datetime.now(UTC)

    # Wilayah sudah ditanam migrasi 0002; benih hanya menonaktifkan satu.
    nonaktif = sesi.get(Wilayah, NUNUKAN)
    assert nonaktif is not None, "migrasi 0002 harus sudah menanam wilayah"
    nonaktif.aktif = False

    sesi.add_all(
        [
            _indikator("ISV-001", "PDRB per Kapita", sekarang, kelompok_makro="Makro Ekonomi"),
            _indikator(
                "ISV-002",
                "Tingkat kemiskinan",
                sekarang,
                arah_baik="TURUN",
                periodisitas="SEMESTERAN",
                bulan_rilis=[3, 9],
            ),
            _indikator("ISV-003", "Indikator Uji Hapus", sekarang),
            _indikator(
                "IUP-001",
                "Usia Harapan Hidup",
                sekarang,
                kelompok="Transformasi Sosial",
                arah_baik=None,
                arah_baik_terverifikasi=False,
            ),
            _indikator(
                "IUP-002",
                "Indikator Belum Diverifikasi",
                sekarang,
                status_verifikasi=StatusVerifikasi.MENUNGGU,
            ),
        ]
    )
    sesi.flush()

    for id_indikator in ("ISV-001", "ISV-002"):
        sesi.add(
            MetadataIndikator(
                id_indikator=id_indikator,
                definisi=f"Definisi {id_indikator}.",
                rumus_mentah="a / b × 100",
                interpretasi="Makin tinggi makin baik.",
                sumber_data="Susenas",
                frekuensi="Tahunan",
                status_metadata="LENGKAP",
                sumber_metadata="RPJPD Provinsi",
                perlu_verifikasi_manual=False,
            )
        )

    def nilai(id_indikator: str, wilayah: str, tahun: int, jenis: str, angka: float) -> NilaiIndikator:
        return NilaiIndikator(
            id_indikator=id_indikator,
            wilayah_kode=wilayah,
            tahun=tahun,
            jenis=jenis,
            nilai=angka,
            sumber="benih skenario",
            status_verifikasi=StatusVerifikasi.DISETUJUI,
            diverifikasi_pada=sekarang,
        )

    sesi.add_all(
        [
            nilai("ISV-001", PROVINSI, 2023, JenisNilai.REALISASI, 100.0),
            nilai("ISV-001", PROVINSI, 2024, JenisNilai.REALISASI, 101.0),
            nilai("ISV-001", PROVINSI, 2029, JenisNilai.TARGET, 150.0),
            nilai("ISV-001", PROVINSI, 2045, JenisNilai.TARGET, 200.0),
            nilai("ISV-001", BULUNGAN, 2024, JenisNilai.REALISASI, NILAI_BULUNGAN_2024),
        ]
    )

    for username, (peran, wilayah, aktif) in AKUN.items():
        sesi.add(
            Pengguna(
                username=username,
                nama=username,
                password_hash=hash_password(SANDI),
                peran=peran,
                wilayah_kode=wilayah,
                aktif=aktif,
                harus_ganti_password=False,
            )
        )
    sesi.commit()
