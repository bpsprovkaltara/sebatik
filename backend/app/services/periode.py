"""Aturan periode rilis indikator: label, pilihan formulir, dan validasi.

`nilai_indikator.periode` menyimpan URUTAN periode di dalam periodisitas
indikatornya (semester 1–2, triwulan 1–4, bulan 1–12); NULL berarti nilai
tahunan. Nama bulan rilis per indikator (`bulan_rilis`) opsional.

Label memakai satu bentuk saja — nama bulan bila bulannya ditentukan, urutan
generik bila tidak. Gabungan seperti "Semester 1 (Maret)" sengaja tidak pernah
dibentuk: dua penanda untuk satu hal hanya menambah kata tanpa menambah makna.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from ..models import JUMLAH_PERIODE, PERIODISITAS, Indikator, JenisNilai, NilaiIndikator, Periodisitas
from . import Penolakan

NAMA_BULAN = (
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
)
ROMAWI = ("I", "II", "III", "IV")


def periodisitas_dari(nilai: str | None) -> Periodisitas:
    """NULL berarti belum ditetapkan, dan diperlakukan sebagai tahunan."""
    return Periodisitas(nilai) if nilai else Periodisitas.TAHUNAN


def nama_periode(jenis: Periodisitas, bulan: Sequence[int], urutan: int) -> str:
    """Nama satu periode tanpa tahun; dipakai label dan pilihan formulir."""
    if jenis == Periodisitas.BULANAN and 1 <= urutan <= len(NAMA_BULAN):
        return NAMA_BULAN[urutan - 1]
    if JUMLAH_PERIODE[jenis] and len(bulan) == JUMLAH_PERIODE[jenis] and 1 <= urutan <= len(bulan):
        return NAMA_BULAN[bulan[urutan - 1] - 1]
    if jenis == Periodisitas.SEMESTERAN:
        return f"Semester {urutan}"
    if jenis == Periodisitas.TRIWULANAN and 1 <= urutan <= len(ROMAWI):
        return f"Triwulan {ROMAWI[urutan - 1]}"
    return f"Periode {urutan}"


def label(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None, periode: int | None, tahun: int) -> str:
    """Label waktu satu nilai, lengkap dengan tahunnya."""
    jenis = periodisitas_dari(periodisitas)
    bulan = list(bulan_rilis or [])
    if periode is None:
        if jenis == Periodisitas.TAHUNAN:
            return f"{NAMA_BULAN[bulan[0] - 1]} {tahun}" if len(bulan) == 1 else str(tahun)
        # Angka lama indikator berkala yang tidak mencatat rilis mana: jangan
        # diklaim sebagai Maret atau September tanpa bukti.
        return f"Tahun {tahun} (rilis tidak tercatat)"
    return f"{nama_periode(jenis, bulan, periode)} {tahun}"


def pilihan_periode(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None) -> list[tuple[int, str]]:
    """Pilihan periode untuk formulir usulan; daftar kosong berarti nilai tahunan."""
    jenis = periodisitas_dari(periodisitas)
    bulan = list(bulan_rilis or [])
    return [(urutan, nama_periode(jenis, bulan, urutan)) for urutan in range(1, JUMLAH_PERIODE[jenis] + 1)]


def atribut_periode(indikator: Indikator) -> dict[str, Any]:
    """Periodisitas, bulan rilis, dan pilihan periode satu indikator — satu bentuk untuk katalog dan detail.

    Label pilihan dirakit di server supaya aturan satu-bentuk ("Maret", bukan
    "Semester 1 (Maret)") tidak ditulis ulang di setiap pemanggil.
    """
    return {
        "periodisitas": indikator.periodisitas,
        "bulan_rilis": indikator.bulan_rilis,
        "pilihan_periode": [
            {"periode": urutan, "label": nama}
            for urutan, nama in pilihan_periode(periodisitas=indikator.periodisitas, bulan_rilis=indikator.bulan_rilis)
        ],
    }


def _sebutkan(nama: Sequence[str]) -> str:
    if len(nama) <= 2:
        return " atau ".join(nama)
    return ", ".join(nama[:-1]) + ", atau " + nama[-1]


def periksa_periode(
    *,
    nama_indikator: str,
    periodisitas: str | None,
    bulan_rilis: Sequence[int] | None,
    jenis: str,
    periode: int | None,
) -> Penolakan | None:
    """Target selalu tahunan; realisasi indikator berkala wajib memilih periodenya."""
    pilihan = pilihan_periode(periodisitas=periodisitas, bulan_rilis=bulan_rilis)
    if jenis == JenisNilai.TARGET or not pilihan:
        if periode is None:
            return None
        alasan = "nilai target" if jenis == JenisNilai.TARGET else "indikator tahunan"
        return Penolakan(422, f"Periode tidak berlaku untuk {alasan}; kosongkan pilihan periode")
    if periode not in {urutan for urutan, _ in pilihan}:
        daftar = _sebutkan([nama for _, nama in pilihan])
        return Penolakan(422, f"{nama_indikator} dilaporkan per {daftar}; pilih salah satu periode")
    return None


def periksa_periode_indikator(indikator: Indikator, *, jenis: str, periode: int | None) -> Penolakan | None:
    """Wrapper `periksa_periode` yang membaca periodisitas/bulan rilis dari indikator."""
    return periksa_periode(
        nama_indikator=indikator.nama_indikator,
        periodisitas=indikator.periodisitas,
        bulan_rilis=indikator.bulan_rilis,
        jenis=jenis,
        periode=periode,
    )


def periksa_atribut_periode(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None) -> Penolakan | None:
    """Bulan rilis opsional, tetapi bila diisi jumlahnya harus pas dengan periodisitas."""
    if periodisitas and periodisitas not in PERIODISITAS:
        return Penolakan(422, f"Periodisitas '{periodisitas}' tidak dikenal")
    bulan = list(bulan_rilis or [])
    if not bulan:
        return None
    jenis = periodisitas_dari(periodisitas)
    if any(not 1 <= b <= 12 for b in bulan):
        return Penolakan(422, "Bulan rilis harus berupa angka 1–12")
    if jenis == Periodisitas.BULANAN:
        return Penolakan(422, "Indikator bulanan tidak memakai bulan rilis")
    diharapkan = 1 if jenis == Periodisitas.TAHUNAN else JUMLAH_PERIODE[jenis]
    if len(bulan) != diharapkan:
        return Penolakan(
            422, f"Indikator {jenis.value.lower()} membutuhkan {diharapkan} bulan rilis, atau kosongkan semuanya"
        )
    if bulan != sorted(set(bulan)):
        return Penolakan(422, "Bulan rilis harus berurutan dan tidak berulang")
    return None


def baca_bulan_rilis(teks: str | None) -> list[int] | None | Penolakan:
    """Isian form "3,9" -> [3, 9]; kosong berarti bulan rilis tidak ditentukan."""
    if teks is None or not teks.strip():
        return None
    try:
        return [int(bagian) for bagian in teks.split(",") if bagian.strip()]
    except ValueError:
        return Penolakan(422, "Bulan rilis harus berupa angka bulan, mis. 3,9")


def cari_pembanding(semua: Sequence[NilaiIndikator], sekarang: NilaiIndikator) -> NilaiIndikator | None:
    """Baris periode yang sama pada tahun sebelumnya (Agustus 2025 -> Agustus 2024).

    Tidak pernah membandingkan lintas bentuk — rilis Agustus tidak dibandingkan
    dengan angka tahunan — karena selisih semacam itu bercampur efek musiman.
    """
    return next(
        (
            baris
            for baris in semua
            if baris.jenis == sekarang.jenis and baris.tahun == sekarang.tahun - 1 and baris.periode == sekarang.periode
        ),
        None,
    )


def label_pembanding(indikator: Indikator, sekarang: NilaiIndikator) -> str:
    """Label periode pembanding yang DIHARAPKAN, ada datanya ataupun tidak.

    Frontend memakainya untuk "vs Agustus 2024" maupun "Pembanding Agustus 2024
    belum tersedia"; ketiadaan datanya ditandai `perubahan` yang null.
    """
    return label(
        periodisitas=indikator.periodisitas,
        bulan_rilis=indikator.bulan_rilis,
        periode=sekarang.periode,
        tahun=sekarang.tahun - 1,
    )


def label_baris(indikator: Indikator, baris: NilaiIndikator) -> str:
    """Label satu baris nilai; tahunnya tahun ASAL data, bukan tahun tampil.

    Baris pengisi celah dari `repositories.nilai.seri()` meminjam angka tahun
    lain — labelnya harus jujur soal tahun yang dipinjam itu.

    Target selalu dilaporkan tahunan by design (`periksa_periode` menolak
    periode pada nilai target), walau indikatornya sendiri periodik — jadi
    barisnya dipaksa memakai bentuk tahunan polos di sini, supaya tidak
    berlabel "rilis tidak tercatat" seperti realisasi periodik tanpa periode.
    """
    if baris.jenis == JenisNilai.TARGET:
        return str(baris.tahun_asal)
    return label(
        periodisitas=indikator.periodisitas,
        bulan_rilis=indikator.bulan_rilis,
        periode=baris.periode,
        tahun=baris.tahun_asal,
    )
