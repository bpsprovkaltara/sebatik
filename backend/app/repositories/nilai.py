"""Query terhadap tabel fakta tunggal `nilai_indikator`.

Menggantikan seluruh SQL mentah yang dulu tersebar untuk enam tabel nilai.
Aturan yang dipakai berulang:

- Hanya baris `DISETUJUI` yang boleh terbaca endpoint publik.
- `periode IS NULL` = nilai tahunan; `periode` terisi = urutan periode di dalam periodisitas indikator.
- Nilai periode terbaru menggantikan nilai tahunan saat ditampilkan.
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from ..models import KODE_PROVINSI, Indikator, JenisNilai, NilaiIndikator, StatusVerifikasi


def _disetujui(stmt: Select) -> Select:
    return stmt.where(NilaiIndikator.status_verifikasi == StatusVerifikasi.DISETUJUI)


def _lingkup(
    stmt: Select,
    id_indikator: str,
    wilayah_kode: str,
    jenis: str | None = None,
    *,
    tahunan: bool = True,
) -> Select:
    stmt = stmt.where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
    )
    if jenis is not None:
        stmt = stmt.where(NilaiIndikator.jenis == jenis)
    if tahunan:
        stmt = stmt.where(NilaiIndikator.periode.is_(None))
    return _disetujui(stmt)


def tahun_realisasi_tersedia(session: Session) -> list[int]:
    """Tahun-tahun yang punya realisasi disetujui, menaik."""
    stmt = _disetujui(
        select(NilaiIndikator.tahun).where(NilaiIndikator.jenis == JenisNilai.REALISASI).distinct()
    ).order_by(NilaiIndikator.tahun)
    return list(session.scalars(stmt))


def ambil(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str,
) -> NilaiIndikator | None:
    """Satu nilai tahunan untuk (indikator, wilayah, tahun, jenis)."""
    stmt = _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis).where(NilaiIndikator.tahun == tahun)
    return session.scalars(stmt).first()


def ambil_tepat(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str,
    periode: int | None,
) -> NilaiIndikator | None:
    """Nilai disetujui dengan kunci alami yang sama persis seperti usulan."""
    stmt = _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis, tahunan=False).where(
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.periode == periode if periode is not None else NilaiIndikator.periode.is_(None),
    )
    return session.scalars(stmt).first()


def nilai_periode_terbaru(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str = JenisNilai.REALISASI,
) -> NilaiIndikator | None:
    """Rilis periode paling akhir yang sudah disetujui pada satu tahun.

    Menggantikan `latest_period_value` lama yang bercabang antara tabel provinsi
    dan tabel wilayah.
    """
    stmt = (
        _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis, tahunan=False)
        .where(NilaiIndikator.tahun == tahun, NilaiIndikator.periode.is_not(None))
        .order_by(NilaiIndikator.periode.desc())
        .limit(1)
    )
    return session.scalars(stmt).first()


def nilai_tampil(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str = JenisNilai.REALISASI,
) -> NilaiIndikator | None:
    """Angka yang ditampilkan: rilis periode terbaru, atau tahunan bila tidak ada.

    Beranda sudah memakai aturan ini lewat `seri()`. Kartu insight dan peta
    memakainya juga supaya wilayah yang hanya punya realisasi semester tidak
    tampil berisi di satu halaman dan `BELUM_ADA_DATA` di halaman lain.
    """
    periodik = nilai_periode_terbaru(session, id_indikator, wilayah_kode, tahun, jenis)
    if periodik is not None:
        return periodik
    return ambil(session, id_indikator, wilayah_kode, tahun, jenis)


def terakhir_terisi_termasuk_periode(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    sampai_tahun: int,
    jenis: str = JenisNilai.REALISASI,
) -> NilaiIndikator | None:
    """Nilai terisi paling akhir, tahunan atau periodik, hingga `sampai_tahun`."""
    stmt = (
        _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis, tahunan=False)
        .where(
            NilaiIndikator.tahun <= sampai_tahun,
            (NilaiIndikator.nilai.is_not(None)) | (NilaiIndikator.nilai_teks.is_not(None)),
        )
        .order_by(NilaiIndikator.tahun.desc(), NilaiIndikator.periode.desc().nullslast())
        .limit(1)
    )
    return session.scalars(stmt).first()


def sebelum_tahun(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str = JenisNilai.REALISASI,
) -> NilaiIndikator | None:
    """Nilai tahunan terdekat sebelum `tahun` (untuk menghitung perubahan)."""
    stmt = (
        _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis)
        .where(NilaiIndikator.tahun < tahun)
        .order_by(NilaiIndikator.tahun.desc())
        .limit(1)
    )
    return session.scalars(stmt).first()


def terakhir_terisi(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    sampai_tahun: int,
    jenis: str = JenisNilai.REALISASI,
) -> NilaiIndikator | None:
    """Nilai tahunan terisi paling akhir hingga `sampai_tahun` inklusif."""
    stmt = (
        _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis)
        .where(
            NilaiIndikator.tahun <= sampai_tahun,
            (NilaiIndikator.nilai.is_not(None)) | (NilaiIndikator.nilai_teks.is_not(None)),
        )
        .order_by(NilaiIndikator.tahun.desc())
        .limit(1)
    )
    return session.scalars(stmt).first()


def seri_teramati(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    jenis: str | None = None,
) -> list[NilaiIndikator]:
    """Rilis disetujui apa adanya: periode terbaru menang, tahun kosong tetap kosong.

    Dipakai perhitungan — analitik, capaian, dan seri YoY insight — yang jawabannya
    berubah kalau satu tahun teramati dilipatgandakan menjadi lima titik identik:
    pertumbuhan jadi nol dan `n` korelasi menggembung. Yang butuh grafik utuh
    memakai `seri()`.
    """
    stmt = _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, jenis, tahunan=False).order_by(
        NilaiIndikator.tahun, NilaiIndikator.jenis, NilaiIndikator.periode.asc().nullsfirst()
    )
    semua = list(session.scalars(stmt))
    # Karena periodenya diurutkan menaik, penetapan terakhir pada kunci yang
    # sama adalah rilis semester/triwulan paling mutakhir.
    terpilih = {(baris.tahun, baris.jenis): baris for baris in semua}
    return [terpilih[kunci] for kunci in sorted(terpilih)]


def seri(
    session: Session,
    id_indikator: str,
    wilayah_kode: str,
    jenis: str | None = None,
) -> list[NilaiIndikator]:
    """Seri tampilan: rilis terbaru menang dan celah 2021–2025 diisi nilai terdekat.

    Baris sintetis hanya hidup di memori dan tidak pernah ditulis ke tabel
    fakta. Saat nilai asli untuk tahun tersebut disetujui, hasil query berikutnya
    otomatis memakai nilai asli itu.
    """
    terpilih = {
        (baris.tahun, baris.jenis): baris for baris in seri_teramati(session, id_indikator, wilayah_kode, jenis)
    }
    realisasi = {
        tahun: baris
        for (tahun, jenis_baris), baris in terpilih.items()
        if jenis_baris == JenisNilai.REALISASI
        and 2021 <= tahun <= 2025
        and (baris.nilai is not None or baris.nilai_teks is not None)
    }
    if realisasi:
        for tahun in range(2021, 2026):
            if (tahun, JenisNilai.REALISASI) in terpilih:
                continue
            sumber = min(realisasi.values(), key=lambda baris: (abs(baris.tahun - tahun), baris.tahun))
            pengisi = NilaiIndikator(
                id_indikator=sumber.id_indikator,
                wilayah_kode=sumber.wilayah_kode,
                tahun=tahun,
                jenis=JenisNilai.REALISASI,
                periode=sumber.periode,
                nilai=sumber.nilai,
                nilai_teks=sumber.nilai_teks,
                satuan_catatan=f"Menggunakan nilai terdekat tahun {sumber.tahun}",
                sumber=sumber.sumber,
                status_verifikasi=StatusVerifikasi.DISETUJUI,
            )
            # Label periode dihitung dari tahun ASAL datanya, bukan tahun tampil.
            pengisi.jadikan_pengisi(sumber.tahun_asal)
            terpilih[(tahun, JenisNilai.REALISASI)] = pengisi
    return [terpilih[kunci] for kunci in sorted(terpilih)]


def seri_lengkap(session: Session, id_indikator: str, wilayah_kode: str) -> list[NilaiIndikator]:
    """Seri tahunan dan periodik sekaligus (dipakai endpoint metadata)."""
    stmt = _disetujui(
        select(NilaiIndikator).where(
            NilaiIndikator.id_indikator == id_indikator,
            NilaiIndikator.wilayah_kode == wilayah_kode,
        )
    ).order_by(NilaiIndikator.tahun, NilaiIndikator.jenis, NilaiIndikator.periode)
    return list(session.scalars(stmt))


def hitung_slot_terisi(
    session: Session,
    id_indikator: Sequence[str],
    tahun_awal: int,
    tahun_akhir: int,
) -> int:
    """Jumlah slot realisasi tahunan terisi pada rentang tahun tertentu."""
    if not id_indikator:
        return 0
    stmt = _disetujui(
        select(func.count())
        .select_from(NilaiIndikator)
        .where(
            NilaiIndikator.id_indikator.in_(id_indikator),
            NilaiIndikator.jenis == JenisNilai.REALISASI,
            NilaiIndikator.periode.is_(None),
            NilaiIndikator.tahun.between(tahun_awal, tahun_akhir),
            (NilaiIndikator.nilai.is_not(None)) | (NilaiIndikator.nilai_teks.is_not(None)),
        )
    )
    return session.scalar(stmt) or 0


def hitung_terisi_tahun(
    session: Session,
    id_indikator: Sequence[str],
    wilayah_kode: str,
    tahun: int,
) -> int:
    """Jumlah indikator yang memiliki realisasi tahunan atau periodik pada satu wilayah."""
    if not id_indikator:
        return 0
    stmt = _disetujui(
        select(func.count(func.distinct(NilaiIndikator.id_indikator)))
        .select_from(NilaiIndikator)
        .where(
            NilaiIndikator.id_indikator.in_(id_indikator),
            NilaiIndikator.wilayah_kode == wilayah_kode,
            NilaiIndikator.jenis == JenisNilai.REALISASI,
            NilaiIndikator.tahun == tahun,
            (NilaiIndikator.nilai.is_not(None)) | (NilaiIndikator.nilai_teks.is_not(None)),
        )
    )
    return session.scalar(stmt) or 0


def diverifikasi_terakhir(session: Session, id_indikator: str, wilayah_kode: str) -> NilaiIndikator | None:
    """Baris realisasi terisi dengan waktu pembaruan paling akhir.

    Diurutkan `diperbarui_pada` lebih dulu karena nilai master tidak punya
    `diverifikasi_pada`; kolom itu jadi cadangan untuk baris lama.
    """
    stmt = (
        _lingkup(select(NilaiIndikator), id_indikator, wilayah_kode, JenisNilai.REALISASI)
        .where((NilaiIndikator.nilai.is_not(None)) | (NilaiIndikator.nilai_teks.is_not(None)))
        .order_by(NilaiIndikator.diperbarui_pada.desc(), NilaiIndikator.diverifikasi_pada.desc().nullslast())
        .limit(1)
    )
    return session.scalars(stmt).first()


# Kolom yang menentukan apakah sebuah baris fakta benar-benar berubah.
# Jejak waktu (`diverifikasi_pada`, `diperbarui_pada`) sengaja TIDAK ikut: ia
# yang justru tidak boleh bergeser saat isinya sama. Kolom baru pada
# `nilai_indikator` yang ingin ikut dimuat lewat dataset WAJIB ditambahkan ke
# sini; kalau lupa, kolom itu dianggap "tidak berubah" dan tidak akan pernah
# diperbarui oleh unggahan.
KOLOM_PERUBAHAN_NILAI = ("nilai", "nilai_teks", "satuan_catatan", "sumber", "usulan_id", "status_verifikasi")


def nilai_tidak_berubah(baris: NilaiIndikator, kolom: dict[str, Any]) -> bool:
    """True bila seluruh kolom yang dimuat sudah sama dengan yang tersimpan.

    Dipakai `upsert` dan `muat_dataset`: baris yang isinya sama tidak ditulis
    ulang, supaya `diperbarui_pada`/`diverifikasi_pada` tidak menampilkan
    pembaruan palsu di halaman Validitas dan angka "nilai dimuat" hanya
    menghitung baris yang benar-benar ditulis.
    """
    return all(getattr(baris, nama) == kolom.get(nama) for nama in KOLOM_PERUBAHAN_NILAI)


def upsert(
    session: Session,
    *,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str,
    periode: int | None = None,
    nilai: float | None = None,
    nilai_teks: str | None = None,
    satuan_catatan: str | None = None,
    sumber: str | None = None,
    usulan_id: int | None = None,
    status_verifikasi: str = StatusVerifikasi.DISETUJUI,
    diverifikasi_pada: datetime | None = None,
) -> tuple[NilaiIndikator, float | None]:
    """Sisipkan atau perbarui satu baris fakta.

    Mengembalikan barisnya beserta nilai lamanya (None bila baru), sehingga
    pemanggil dapat mencatat log perubahan tanpa query tambahan. Baris yang
    isinya sama persis dikembalikan apa adanya tanpa ditulis — jejak waktunya
    tidak ikut bergeser tanpa alasan.

    Tidak memakai `ON CONFLICT` dialek tertentu supaya jalur tulis yang sama
    berlaku di SQLite maupun PostgreSQL.
    """
    stmt = select(NilaiIndikator).where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.jenis == jenis,
        NilaiIndikator.periode.is_(None) if periode is None else NilaiIndikator.periode == periode,
    )
    baris = session.scalars(stmt).first()
    nilai_lama = baris.nilai if baris else None

    kolom_baru = {
        "nilai": nilai,
        "nilai_teks": nilai_teks,
        "satuan_catatan": satuan_catatan,
        "sumber": sumber,
        "usulan_id": usulan_id,
        "status_verifikasi": status_verifikasi,
    }
    # Baris yang isinya sama persis tidak ditulis ulang: kalau tidak, setiap
    # unggahan menaikkan `diperbarui_pada` 665 baris sekaligus tanpa satu nilai
    # pun berubah (dan tanpa satu baris pun di `log_perubahan`).
    if baris is not None and nilai_tidak_berubah(baris, kolom_baru):
        return baris, nilai_lama

    if baris is None:
        baris = NilaiIndikator(
            id_indikator=id_indikator,
            wilayah_kode=wilayah_kode,
            tahun=tahun,
            jenis=jenis,
            periode=periode,
        )
        session.add(baris)

    baris.nilai = nilai
    baris.nilai_teks = nilai_teks
    baris.satuan_catatan = satuan_catatan
    baris.sumber = sumber
    baris.usulan_id = usulan_id
    baris.status_verifikasi = status_verifikasi
    baris.diverifikasi_pada = diverifikasi_pada or datetime.now(UTC)
    # Keterangan pembaruan halaman Validitas memakai kolom ini; nilai yang
    # dimuat admin juga harus punya tanggal walau tak pernah diverifikasi.
    baris.diperbarui_pada = baris.diverifikasi_pada
    return baris, nilai_lama


def ambil_baris(
    session: Session,
    *,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str,
    periode: int | None,
) -> NilaiIndikator | None:
    """Satu baris pada kunci alaminya, status apa pun (untuk memeriksa asal usulnya)."""
    stmt = select(NilaiIndikator).where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.jenis == jenis,
        NilaiIndikator.periode.is_(None) if periode is None else NilaiIndikator.periode == periode,
    )
    return session.scalars(stmt).first()


def _teks_tahunan_master() -> Select:
    """Baris tahunan master yang hanya berisi teks — kandidat pemecahan per periode.

    `usulan_id IS NULL` adalah pagarnya: nilai hasil verifikasi operator tidak
    pernah disentuh jalur massal.
    """
    return select(NilaiIndikator).where(
        NilaiIndikator.periode.is_(None),
        NilaiIndikator.usulan_id.is_(None),
        NilaiIndikator.nilai.is_(None),
        NilaiIndikator.nilai_teks.is_not(None),
    )


def teks_tahunan_master(session: Session, id_indikator: str) -> list[NilaiIndikator]:
    stmt = _teks_tahunan_master().where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.jenis == JenisNilai.REALISASI,
    )
    return list(session.scalars(stmt.order_by(NilaiIndikator.wilayah_kode, NilaiIndikator.tahun)))


def hapus(session: Session, baris: NilaiIndikator) -> None:
    session.delete(baris)


def hapus_teks_tahunan_master(session: Session, *, id_indikator: str, wilayah_kode: str, tahun: int, jenis: str) -> int:
    """Hapus sel teks multi-rilis yang barusan digantikan baris per periode."""
    stmt = _teks_tahunan_master().where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.jenis == jenis,
    )
    baris = list(session.scalars(stmt))
    for satu in baris:
        hapus(session, satu)
    return len(baris)


def semua_nilai_provinsi(session: Session) -> list[NilaiIndikator]:
    """Seluruh nilai provinsi, tahunan maupun periodik — dipakai penyusunan diff unggahan massal.

    Tanpa filter `periode IS NULL`: rilis semester/triwulan yang dibawa
    unggahan workbook (lihat `src/etl/transform/periode.py`) wajib ikut
    kunci diff, bukan hanya baris tahunan — kalau tidak, baris periode baru
    dan penghapusan sel teks tahunan yang digantikannya tidak pernah
    terlihat di pratinjau maupun log audit.
    """
    stmt = select(NilaiIndikator).where(NilaiIndikator.wilayah_kode == KODE_PROVINSI)
    return list(session.scalars(stmt))


def semua_nilai_wilayah(session: Session, wilayah_kode: str) -> list[NilaiIndikator]:
    """Seluruh nilai tahunan satu wilayah — dipakai penyusunan diff usulan massal.

    Tanpa filter status verifikasi, sama seperti `semua_nilai_provinsi`: diff
    harus membandingkan dengan seluruh baris yang menempati kunci alami, bukan
    hanya yang sudah disetujui.
    """
    stmt = select(NilaiIndikator).where(
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.periode.is_(None),
    )
    return list(session.scalars(stmt))


def semua_indikator_ringkas(session: Session) -> list[Indikator]:
    """Dimensi indikator seadanya, tanpa filter verifikasi (untuk diff)."""
    return list(session.scalars(select(Indikator)))
