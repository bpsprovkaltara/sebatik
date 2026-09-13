"""Query terhadap tabel alur tata kelola: usulan, bukti, log, unggahan."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session, aliased

from ..models import (
    BuktiDukung,
    BuktiMassal,
    KetersediaanWilayah,
    LogAktivitas,
    LogPerubahan,
    Pengguna,
    StatusUnggahan,
    StatusVerifikasi,
    UnggahanExcel,
    UsulanMassal,
    UsulanNilai,
    Wilayah,
)

# Batas aman daftar log; tanpa ini panel admin memuat seluruh riwayat.
BATAS_LOG = 500


def ambil_usulan(session: Session, usulan_id: int) -> UsulanNilai | None:
    return session.get(UsulanNilai, usulan_id)


def ambil_usulan_menunggu(session: Session, usulan_id: int) -> UsulanNilai | None:
    stmt = select(UsulanNilai).where(UsulanNilai.id == usulan_id, UsulanNilai.status == StatusVerifikasi.MENUNGGU)
    return session.scalars(stmt).first()


def daftar_usulan(
    session: Session,
    *,
    status: str | None = None,
    pengusul_id: int | None = None,
    kosongkan: bool = False,
) -> list[dict[str, Any]]:
    """Daftar usulan beserta nama pengusul, verifikator, wilayah, jumlah bukti.

    `kosongkan=True` dipakai untuk verifikator non-provinsi yang secara aturan
    tidak berhak melihat antrean apa pun.
    """
    if kosongkan:
        return []

    pengusul = aliased(Pengguna)
    verifikator = aliased(Pengguna)
    jumlah_bukti = (
        select(func.count()).select_from(BuktiDukung).where(BuktiDukung.usulan_id == UsulanNilai.id).scalar_subquery()
    )

    stmt = (
        select(
            UsulanNilai,
            pengusul.nama.label("pengusul"),
            pengusul.peran.label("peran_pengusul"),
            Wilayah.nama.label("wilayah"),
            verifikator.nama.label("verifikator"),
            jumlah_bukti.label("jumlah_bukti"),
        )
        .join(pengusul, pengusul.id == UsulanNilai.pengusul_id)
        .join(verifikator, verifikator.id == UsulanNilai.verifikator_id, isouter=True)
        .join(Wilayah, Wilayah.kode == UsulanNilai.wilayah_kode, isouter=True)
        .order_by(UsulanNilai.dibuat_pada.desc())
    )
    if status:
        stmt = stmt.where(UsulanNilai.status == status)
    if pengusul_id is not None:
        stmt = stmt.where(UsulanNilai.pengusul_id == pengusul_id)

    hasil = []
    for baris in session.execute(stmt):
        usulan: UsulanNilai = baris[0]
        hasil.append(
            {
                "id": usulan.id,
                "id_indikator": usulan.id_indikator,
                "wilayah_kode": usulan.wilayah_kode,
                "tahun": usulan.tahun,
                "jenis": usulan.jenis,
                "periode": usulan.periode,
                "nilai": usulan.nilai,
                "sumber": usulan.sumber,
                "catatan": usulan.catatan,
                "status": usulan.status,
                "pengusul_id": usulan.pengusul_id,
                "verifikator_id": usulan.verifikator_id,
                "alasan_verifikasi": usulan.alasan_verifikasi,
                "dibuat_pada": usulan.dibuat_pada,
                "dikirim_pada": usulan.dikirim_pada,
                "diverifikasi_pada": usulan.diverifikasi_pada,
                "pengusul": baris.pengusul,
                "peran_pengusul": baris.peran_pengusul,
                "wilayah": baris.wilayah,
                "verifikator": baris.verifikator,
                "jumlah_bukti": baris.jumlah_bukti,
            }
        )
    return hasil


def buat_usulan(session: Session, **kolom: Any) -> UsulanNilai:
    usulan = UsulanNilai(**kolom)
    session.add(usulan)
    session.flush()  # dibutuhkan agar id tersedia untuk penamaan folder bukti
    return usulan


def putuskan_usulan(
    usulan: UsulanNilai, *, keputusan: str, alasan: str | None, verifikator_id: int, waktu: Any
) -> None:
    usulan.status = keputusan
    usulan.verifikator_id = verifikator_id
    usulan.alasan_verifikasi = alasan
    usulan.diverifikasi_pada = waktu


def daftar_bukti(session: Session, usulan_id: int) -> list[BuktiDukung]:
    stmt = select(BuktiDukung).where(BuktiDukung.usulan_id == usulan_id).order_by(BuktiDukung.id)
    return list(session.scalars(stmt))


def ambil_bukti(session: Session, usulan_id: int, bukti_id: int) -> BuktiDukung | None:
    stmt = select(BuktiDukung).where(BuktiDukung.id == bukti_id, BuktiDukung.usulan_id == usulan_id)
    return session.scalars(stmt).first()


def catat_bukti(session: Session, **kolom: Any) -> BuktiDukung:
    bukti = BuktiDukung(**kolom)
    session.add(bukti)
    return bukti


def catat_perubahan(
    session: Session,
    *,
    pengguna_id: int | None,
    id_indikator: str | None,
    field: str,
    nilai_lama: str | None,
    nilai_baru: str | None,
    sumber_perubahan: str,
    referensi_id: str | None = None,
    catatan: str | None = None,
) -> LogPerubahan:
    log = LogPerubahan(
        pengguna_id=pengguna_id,
        id_indikator=id_indikator,
        field=field,
        nilai_lama=nilai_lama,
        nilai_baru=nilai_baru,
        sumber_perubahan=sumber_perubahan,
        referensi_id=referensi_id,
        catatan=catatan,
    )
    session.add(log)
    return log


def catat_aktivitas(
    session: Session,
    *,
    pengguna_id: int | None,
    aksi: str,
    objek_tipe: str | None = None,
    objek_id: str | None = None,
    detail: dict[str, Any] | str | None = None,
) -> LogAktivitas:
    log = LogAktivitas(
        pengguna_id=pengguna_id,
        aksi=aksi,
        objek_tipe=objek_tipe,
        objek_id=objek_id,
        detail=json.dumps(detail, ensure_ascii=False) if isinstance(detail, dict) else detail,
    )
    session.add(log)
    return log


def daftar_log_perubahan(session: Session, batas: int = BATAS_LOG) -> list[dict[str, Any]]:
    stmt = (
        select(LogPerubahan, Pengguna.username)
        .join(Pengguna, Pengguna.id == LogPerubahan.pengguna_id, isouter=True)
        .order_by(LogPerubahan.waktu.desc())
        .limit(batas)
    )
    return [
        {
            "id": log.id,
            "waktu": log.waktu,
            "pengguna_id": log.pengguna_id,
            "id_indikator": log.id_indikator,
            "field": log.field,
            "nilai_lama": log.nilai_lama,
            "nilai_baru": log.nilai_baru,
            "sumber_perubahan": log.sumber_perubahan,
            "referensi_id": log.referensi_id,
            "catatan": log.catatan,
            "username": username,
        }
        for log, username in session.execute(stmt)
    ]


def ambil_unggahan_menunggu(session: Session, unggahan_id: int) -> UnggahanExcel | None:
    stmt = select(UnggahanExcel).where(UnggahanExcel.id == unggahan_id, UnggahanExcel.status == "MENUNGGU_PERSETUJUAN")
    return session.scalars(stmt).first()


def tolak_unggahan(unggahan: UnggahanExcel, *, alasan: str, waktu: Any) -> None:
    unggahan.status = StatusUnggahan.DITOLAK
    unggahan.alasan_penolakan = alasan
    unggahan.ditolak_pada = waktu


def gugurkan_unggahan_lebih_lama(session: Session, id_acuan: int, waktu: Any) -> None:
    """Unggahan menunggu yang lebih lama dari unggahan yang baru disetujui.

    Menyetujuinya belakangan akan menimpa angka yang lebih baru dengan berkas
    yang lebih tua, jadi statusnya diputus di transaksi persetujuan yang sama.
    """
    session.execute(
        update(UnggahanExcel)
        .where(UnggahanExcel.status == StatusUnggahan.MENUNGGU_PERSETUJUAN, UnggahanExcel.id < id_acuan)
        .values(status=StatusUnggahan.DITOLAK, alasan_penolakan=f"Digantikan unggahan #{id_acuan}", ditolak_pada=waktu)
    )


def catat_unggahan(session: Session, **kolom: Any) -> UnggahanExcel:
    unggahan = UnggahanExcel(**kolom)
    session.add(unggahan)
    session.flush()
    return unggahan


def ambil_pengusul(session: Session, pengguna_id: int | None) -> Pengguna | None:
    """Akun pengusul sebuah usulan, untuk menampilkan nama pembaru data."""
    return session.get(Pengguna, pengguna_id) if pengguna_id else None


def punya_usulan(session: Session, id_indikator: str) -> bool:
    """Apakah indikator masih diacu baris `usulan_nilai`.

    `usulan_nilai.id_indikator` adalah FK NOT NULL tanpa ON DELETE, jadi
    menghapus indikator yang masih punya usulan akan menggagalkan transaksi
    di tingkat basis data. Dipakai service untuk menolaknya lebih dulu
    dengan pesan yang jelas.
    """
    stmt = select(UsulanNilai.id).where(UsulanNilai.id_indikator == id_indikator).limit(1)
    return session.scalars(stmt).first() is not None


def hitung_usulan_menunggu(session: Session, id_indikator: str) -> int:
    stmt = (
        select(func.count())
        .select_from(UsulanNilai)
        .where(UsulanNilai.id_indikator == id_indikator, UsulanNilai.status == StatusVerifikasi.MENUNGGU)
    )
    return session.scalar(stmt) or 0


def diff_massal_menunggu(session: Session) -> list[str | None]:
    """`ringkasan_diff` setiap batch massal yang belum diputus.

    Isi berkasnya tidak difan-out ke tabel, jadi indikator yang disebut sebuah
    batch hanya bisa dibaca dari diff tersimpan ini.
    """
    stmt = select(UsulanMassal.ringkasan_diff).where(UsulanMassal.status == StatusVerifikasi.MENUNGGU)
    return list(session.scalars(stmt))


def hapus_usulan_indikator(session: Session, id_indikator: str) -> None:
    """Hapus usulan sebelum indikator agar FK lama tidak menggagalkan transaksi.

    Bukti dan keputusan verifikasi mengikuti ON DELETE CASCADE, sedangkan
    nilai yang berasal dari usulan mempertahankan integritas lewat SET NULL.
    """
    session.execute(delete(UsulanNilai).where(UsulanNilai.id_indikator == id_indikator))
    session.flush()


def lepaskan_log_perubahan(session: Session, id_indikator: str) -> None:
    """Putuskan kaitan jejak perubahan dari indikator yang akan dihapus.

    `log_perubahan` bersifat append-only, jadi barisnya tidak ikut dihapus:
    kolom FK-nya (nullable) dikosongkan supaya riwayat field tetap ada
    sementara indikatornya boleh hilang. Jejak bahwa indikator itu pernah
    ada dan dihapus tersimpan di `log_aktivitas` (aksi indikator_dihapus,
    lengkap dengan objek_id dan snapshot detailnya).
    """
    session.execute(update(LogPerubahan).where(LogPerubahan.id_indikator == id_indikator).values(id_indikator=None))
    session.flush()


def daftar_unggahan(session: Session, batas: int = 10) -> list[tuple[UnggahanExcel, str | None]]:
    """Unggahan terakhir beserta nama pengunggahnya, untuk riwayat panel admin."""
    stmt = (
        select(UnggahanExcel, Pengguna.username)
        .join(Pengguna, Pengguna.id == UnggahanExcel.pengguna_id, isouter=True)
        .order_by(UnggahanExcel.dibuat_pada.desc(), UnggahanExcel.id.desc())
        .limit(batas)
    )
    return [(baris, username) for baris, username in session.execute(stmt)]


# --- usulan massal operator ------------------------------------------------
#
# Satu berkas = satu unit keputusan, jadi tabelnya berperan sebagai header
# batch: nilainya tidak difan-out ke `usulan_nilai`, melainkan tetap di arsip.


def catat_usulan_massal(session: Session, **kolom: Any) -> UsulanMassal:
    massal = UsulanMassal(**kolom)
    session.add(massal)
    session.flush()  # id dibutuhkan untuk penamaan folder bukti
    return massal


def ambil_usulan_massal(session: Session, massal_id: int) -> UsulanMassal | None:
    return session.get(UsulanMassal, massal_id)


def ambil_usulan_massal_menunggu(session: Session, massal_id: int) -> UsulanMassal | None:
    stmt = select(UsulanMassal).where(
        UsulanMassal.id == massal_id,
        UsulanMassal.status == StatusVerifikasi.MENUNGGU,
    )
    return session.scalars(stmt).first()


def daftar_usulan_massal(
    session: Session, *, pengusul_id: int | None = None, batas: int = 20
) -> list[tuple[UsulanMassal, str | None]]:
    """Batch terbaru beserta nama pengunggahnya, untuk riwayat dan antrean."""
    stmt = (
        select(UsulanMassal, Pengguna.username)
        .join(Pengguna, Pengguna.id == UsulanMassal.pengusul_id, isouter=True)
        .order_by(UsulanMassal.dibuat_pada.desc(), UsulanMassal.id.desc())
        .limit(batas)
    )
    if pengusul_id is not None:
        stmt = stmt.where(UsulanMassal.pengusul_id == pengusul_id)
    return [(baris, username) for baris, username in session.execute(stmt)]


def putuskan_usulan_massal(
    massal: UsulanMassal, *, keputusan: str, alasan: str | None, verifikator_id: int, waktu: Any
) -> None:
    massal.status = keputusan
    massal.verifikator_id = verifikator_id
    massal.alasan_penolakan = alasan
    massal.diputus_pada = waktu


def catat_bukti_massal(session: Session, **kolom: Any) -> BuktiMassal:
    bukti = BuktiMassal(**kolom)
    session.add(bukti)
    return bukti


def daftar_bukti_massal(session: Session, massal_id: int) -> list[BuktiMassal]:
    stmt = select(BuktiMassal).where(BuktiMassal.massal_id == massal_id).order_by(BuktiMassal.id)
    return list(session.scalars(stmt))


def ambil_bukti_massal(session: Session, massal_id: int, bukti_id: int) -> BuktiMassal | None:
    stmt = select(BuktiMassal).where(BuktiMassal.id == bukti_id, BuktiMassal.massal_id == massal_id)
    return session.scalars(stmt).first()


def upsert_ketersediaan_wilayah(
    session: Session,
    *,
    id_indikator: str,
    wilayah_kode: str,
    status: str,
    sumber: str | None,
    waktu: Any,
) -> KetersediaanWilayah:
    """Sisipkan atau perbarui satu klaim ketersediaan.

    Ditulis sebagai SELECT lalu UPDATE/INSERT, bukan `ON CONFLICT` dialek
    tertentu, supaya jalur tulis yang sama berlaku di SQLite maupun PostgreSQL —
    aturan yang sama dipakai `repositories/nilai.py::upsert`.
    """
    baris = session.get(KetersediaanWilayah, (id_indikator, wilayah_kode))
    if baris is None:
        baris = KetersediaanWilayah(
            id_indikator=id_indikator,
            wilayah_kode=wilayah_kode,
            status=status,
            sumber=sumber,
            diubah_pada=waktu,
        )
        session.add(baris)
        # Baris yang masih tertunda belum masuk peta identitas, sehingga
        # `session.get` berikutnya untuk kunci yang sama akan mengembalikan None
        # dan menyisipkan duplikat. Satu berkas memuat puluhan baris
        # ketersediaan, jadi kasus ini bukan teoretis.
        session.flush()
        return baris
    baris.status = status
    baris.sumber = sumber
    baris.diubah_pada = waktu
    return baris
