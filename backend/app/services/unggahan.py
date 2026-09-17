"""Unggahan Excel indikator: validasi, diff, dan penerapan setelah disetujui.

Alurnya sengaja dua langkah. Admin mengunggah `.xlsx`, server mengarsipkan
berkasnya lalu menyusun pratinjau perubahan; pemuatan ke basis data baru
terjadi setelah persetujuan eksplisit.

Konversi Excel dilakukan di `src/etl/excel.py` dan hasilnya tetap wajib lolos
`validasi_dataset()` — yang berpindah hanyalah tempat konversi, bukan
ketatnya pemeriksaan.

Nilai yang berasal dari alur verifikasi operator (`usulan_id` terisi)
dilindungi: baris seperti itu dilaporkan sebagai konflik di pratinjau dan
tidak pernah ditimpa unggahan massal.
"""

from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, NamedTuple

from sqlalchemy.orm import Session

from ..config import settings
from ..models import KODE_PROVINSI, StatusUnggahan
from ..repositories import nilai as repo_nilai
from ..repositories import tata_kelola as repo_tata_kelola
from . import Penolakan

# Kunci nilai provinsi sebagaimana dipakai diff: (id, tahun, jenis, periode).
# `periode` None berarti baris tahunan; terisi berarti rilis semester/triwulan.
KunciNilai = tuple[str, int, str, int | None]

# Nilai yang dibandingkan dan ditampilkan: angka bila ada, kalau tidak teks
# aslinya. Baik dataset unggahan maupun baris DB memakai bentuk ini supaya
# baris berteks (dan penghapusannya saat digantikan rilis periode) ikut
# terlihat di diff, bukan hanya diam-diam berubah jadi None.
NilaiTampil = float | str | None


class BerkasTidakValid(Exception):
    """Berkas unggahan tidak memenuhi syarat untuk diproses."""


class HasilPratinjau(NamedTuple):
    path_arsip: Path
    path_staging: Path
    diff: dict[str, Any]


def berekstensi_excel(nama_berkas: str | None) -> bool:
    return bool(nama_berkas) and str(nama_berkas).lower().endswith(".xlsx")


def berekstensi_xls_lama(nama_berkas: str | None) -> bool:
    """`.xls` biner lama; openpyxl tidak membacanya, jadi pesannya dibedakan."""
    return bool(nama_berkas) and str(nama_berkas).lower().endswith(".xls")


def ukuran_wajar(jumlah_byte: int) -> bool:
    return jumlah_byte <= settings.max_unggah_bytes


def arsipkan(isi: bytes) -> Path:
    direktori = Path(settings.archive_dir)
    direktori.mkdir(parents=True, exist_ok=True)
    berkas = direktori / f"{datetime.now(UTC):%Y%m%d-%H%M%S}-{uuid.uuid4()}.xlsx"
    berkas.write_bytes(isi)
    return berkas


def _dataset_dari_arsip(path: Path, nama_asli: str | None = None) -> dict[str, Any]:
    """Baca ulang berkas arsip `.xlsx` menjadi dataset tervalidasi.

    Pratinjau dan penerapan sama-sama mem-parsing ulang berkas yang sama.
    Untuk 86 + ~660 baris biayanya milidetik, dan cara ini menghindari
    penambahan kolom baru di tabel `unggahan_excel` (tanpa migrasi).

    `nama_asli` dipakai sebagai provenance (`sumber_master`/`sumber`) supaya
    yang tercatat adalah nama berkas yang diunggah admin, bukan nama arsip
    ber-UUID di disk.
    """
    from src.etl.database import DatasetTidakValid, transformasi_workbook_excel

    try:
        return transformasi_workbook_excel(path.read_bytes(), nama_asli or path.name)
    except DatasetTidakValid as exc:
        raise BerkasTidakValid(str(exc)) from exc
    except OSError as exc:
        raise BerkasTidakValid(f"Arsip unggahan tidak dapat dibaca: {exc}") from exc


def _tampil(nilai: float | None, nilai_teks: str | None) -> NilaiTampil:
    return nilai if nilai is not None else nilai_teks


def _kunci_urut(kunci: KunciNilai) -> tuple[str, int, str, int]:
    """Urutan tampil: periode None (tahunan) mendahului periode terisi."""
    return (kunci[0], kunci[1], kunci[2], -1 if kunci[3] is None else kunci[3])


def _ringkas_dataset(dataset: dict[str, Any]) -> tuple[dict[str, str], dict[KunciNilai, NilaiTampil]]:
    data = dataset["data"]
    indikator = {baris["id_indikator"]: baris["nama_indikator"] for baris in data["indikator"]}
    nilai = {
        (baris["id_indikator"], baris["tahun"], baris["jenis"], baris.get("periode")): _tampil(
            baris["nilai"], baris.get("nilai_teks")
        )
        for baris in data["nilai_indikator"]
        if baris.get("wilayah_kode") == KODE_PROVINSI
    }
    return indikator, nilai


def _konflik(
    baris_provinsi: list[Any], nilai_baru: dict[KunciNilai, NilaiTampil]
) -> dict[KunciNilai, tuple[NilaiTampil, int | None]]:
    """Baris hasil verifikasi yang nilainya akan berubah bila unggahan dimuat.

    Baris provinsi dibaca sekali oleh pemanggil lalu diteruskan ke sini supaya
    `susun_diff`/`terapkan` tidak menembak query yang sama dua kali; objek
    `NilaiIndikator` utuh membawa `usulan_id` tanpa query tambahan.
    """
    hasil: dict[KunciNilai, tuple[NilaiTampil, int | None]] = {}
    for baris in baris_provinsi:
        if baris.usulan_id is None:
            continue
        kunci = (baris.id_indikator, baris.tahun, baris.jenis, baris.periode)
        lama = _tampil(baris.nilai, baris.nilai_teks)
        if kunci not in nilai_baru or nilai_baru[kunci] == lama:
            continue
        hasil[kunci] = (lama, baris.usulan_id)
    return hasil


def _lewati_dari_konflik(konflik: dict[KunciNilai, tuple[NilaiTampil, int | None]]) -> set[tuple[Any, ...]]:
    """Kunci lima unsur sesuai kontrak `muat_dataset(lewati_nilai=...)`."""
    return {(id_indikator, KODE_PROVINSI, tahun, jenis, periode) for id_indikator, tahun, jenis, periode in konflik}


def _teks_tahunan_dari_baris(baris_provinsi: list[Any]) -> dict[tuple[str, int, str], str]:
    """`(id, tahun, jenis)` -> teks baris tahunan master yang bisa dihapus unggahan.

    Predikat ini sama dengan `repo_nilai._teks_tahunan_master`: hanya baris
    yang `muat_dataset` benar-benar boleh hapus saat rilis periode
    menggantikannya (lihat modul itu untuk alasan pagar `usulan_id`).
    """
    return {
        (baris.id_indikator, baris.tahun, baris.jenis): baris.nilai_teks
        for baris in baris_provinsi
        if baris.periode is None and baris.nilai is None and baris.nilai_teks is not None and baris.usulan_id is None
    }


def pilih_perubahan(
    nilai_lama: dict[KunciNilai, NilaiTampil],
    nilai_baru: dict[KunciNilai, NilaiTampil],
    konflik: dict[KunciNilai, tuple[NilaiTampil, int | None]],
    dihapus: set[KunciNilai],
) -> list[KunciNilai]:
    """Kunci yang benar-benar berubah, terurut seperti tampilan pratinjau.

    Kunci yang hanya ada di basis data TIDAK dilaporkan kecuali ia benar-benar
    dihapus penerapan (`dihapus`): `muat_dataset` hanya meng-upsert kunci yang
    ada di berkas, jadi melaporkannya sebagai "berubah menjadi kosong" membuat
    admin memutuskan atas gambaran yang salah. Aturan yang sama sudah dipakai
    jalur operator (`services.usulan_massal.susun_diff_memori`).
    """
    hasil: list[KunciNilai] = []
    for kunci in sorted(set(nilai_lama) | set(nilai_baru), key=_kunci_urut):
        if kunci in konflik:
            continue
        if kunci in nilai_baru:
            if nilai_lama.get(kunci) != nilai_baru[kunci]:
                hasil.append(kunci)
        elif kunci in dihapus:
            hasil.append(kunci)
    return hasil


def kunci_yang_dihapus(
    nilai_baru: dict[KunciNilai, NilaiTampil],
    teks_tahunan_lama: dict[tuple[str, int, str], str],
    konflik: dict[KunciNilai, tuple[NilaiTampil, int | None]],
) -> set[KunciNilai]:
    """Sel teks tahunan yang benar-benar akan dihapus `muat_dataset`.

    `muat_dataset` menghapus sel teks tahunan begitu SALAH SATU rilis
    periodenya dimuat, dan rilis yang dilindungi `usulan_id` tidak dimuat —
    syarat yang sama dipakai `terapkan()` saat mencatat audit penghapusan.
    """
    induk_periodik: dict[tuple[str, int, str], list[KunciNilai]] = {}
    for kunci in nilai_baru:
        if kunci[3] is not None:
            induk_periodik.setdefault((kunci[0], kunci[1], kunci[2]), []).append(kunci)
    hasil: set[KunciNilai] = set()
    for induk, daftar in induk_periodik.items():
        if induk not in teks_tahunan_lama or all(kunci in konflik for kunci in daftar):
            continue
        hasil.add((*induk, None))
    return hasil


def susun_diff(
    session: Session, path_staging: Path, nama_asli: str | None = None
) -> tuple[dict[str, Any], dict[KunciNilai, tuple[NilaiTampil, int | None]]]:
    """Bandingkan dataset unggahan dengan nilai provinsi yang berlaku.

    Kunci yang hanya ada di basis data TIDAK dilaporkan: `muat_dataset` hanya
    meng-upsert kunci yang ada di berkas, jadi tidak ada yang terhapus. Satu-
    satunya penghapusan nyata adalah sel teks tahunan yang digantikan rilis
    periode (lihat `src/etl/transform/periode.py`) — dihitung `kunci_yang_dihapus`
    dan tetap muncul di `nilai_berubah` dengan `baru: None`.
    """
    dataset = _dataset_dari_arsip(path_staging, nama_asli)
    indikator_baru, nilai_baru = _ringkas_dataset(dataset)
    indikator_lama = {item.id_indikator: item.nama_indikator for item in repo_nilai.semua_indikator_ringkas(session)}
    baris_provinsi = repo_nilai.semua_nilai_provinsi(session)
    nilai_lama = {
        (baris.id_indikator, baris.tahun, baris.jenis, baris.periode): _tampil(baris.nilai, baris.nilai_teks)
        for baris in baris_provinsi
    }
    teks_tahunan_lama = _teks_tahunan_dari_baris(baris_provinsi)
    konflik = _konflik(baris_provinsi, nilai_baru)
    dihapus = kunci_yang_dihapus(nilai_baru, teks_tahunan_lama, konflik)

    berubah = [
        {
            "id": kunci[0],
            "tahun": kunci[1],
            "jenis": kunci[2],
            "periode": kunci[3],
            "lama": nilai_lama.get(kunci),
            "baru": nilai_baru.get(kunci),
        }
        for kunci in pilih_perubahan(nilai_lama, nilai_baru, konflik, dihapus)
    ]
    dilindungi = [
        {
            "id": kunci[0],
            "tahun": kunci[1],
            "jenis": kunci[2],
            "periode": kunci[3],
            "lama": konflik[kunci][0],
            "baru": nilai_baru.get(kunci),
            "usulan_id": konflik[kunci][1],
        }
        for kunci in sorted(konflik, key=_kunci_urut)
    ]
    diff = {
        "indikator_baru": sorted(set(indikator_baru) - set(indikator_lama)),
        "indikator_hilang": sorted(set(indikator_lama) - set(indikator_baru)),
        "nilai_berubah": berubah,
        "nilai_konflik": dilindungi,
        "ringkasan": {
            "indikator": len(indikator_baru),
            "nilai_dimuat": len(nilai_baru) - len(konflik),
            "nilai_dilindungi": len(konflik),
        },
    }
    return diff, konflik


def terapkan(session: Session, unggahan: Any, pengguna_id: int | None) -> int:
    """Muat dimensi, metadata, dan fakta dari unggahan dalam transaksi persetujuan."""
    path_staging = Path(unggahan.path_arsip)
    if not path_staging.exists():
        raise BerkasTidakValid("Berkas unggahan tidak ditemukan")

    from src.etl.database import muat_dataset

    dataset = _dataset_dari_arsip(path_staging, unggahan.nama_file_asli)
    _, nilai_baru = _ringkas_dataset(dataset)
    # Diambil sekali sebagai objek utuh: dipakai untuk nilai tampil ("sebelum")
    # DAN untuk mendeteksi baris tahunan berteks yang akan dihapus muat_dataset
    # — keduanya harus dibaca sebelum baris itu benar-benar terhapus di bawah.
    baris_provinsi = repo_nilai.semua_nilai_provinsi(session)
    nilai_lama = {
        (baris.id_indikator, baris.tahun, baris.jenis, baris.periode): _tampil(baris.nilai, baris.nilai_teks)
        for baris in baris_provinsi
    }
    teks_tahunan_lama = _teks_tahunan_dari_baris(baris_provinsi)
    # Dihitung ulang, bukan dibaca dari ringkasan_diff yang tersimpan: basis
    # data bisa berubah antara pratinjau dan persetujuan.
    konflik = _konflik(baris_provinsi, nilai_baru)

    hasil = muat_dataset(session, dataset, lewati_nilai=_lewati_dari_konflik(konflik))

    kunci_periodik_per_induk: dict[tuple[str, int, str], list[KunciNilai]] = {}
    for kunci, nilai in nilai_baru.items():
        if kunci in konflik:
            continue
        lama = nilai_lama.get(kunci)
        if lama != nilai:
            id_indikator, tahun, jenis, periode = kunci
            field = f"nilai:{tahun}:{jenis}" if periode is None else f"nilai:{tahun}:{jenis}:{periode}"
            repo_tata_kelola.catat_perubahan(
                session,
                pengguna_id=pengguna_id,
                id_indikator=id_indikator,
                field=field,
                nilai_lama=None if lama is None else str(lama),
                nilai_baru=str(nilai),
                sumber_perubahan="unggah",
                referensi_id=str(unggahan.id),
            )
        if kunci[3] is not None:
            induk = (kunci[0], kunci[1], kunci[2])
            kunci_periodik_per_induk.setdefault(induk, []).append(kunci)

    # `muat_dataset` menghapus sel teks tahunan master begitu SALAH SATU rilis
    # periodenya berhasil dimuat (lihat `hapus_teks_tahunan_master` di
    # `src/etl/database.py`); log audit mengikuti syarat yang persis sama
    # supaya tidak melaporkan penghapusan yang sebenarnya tidak terjadi
    # (mis. seluruh rilis periode kebetulan terlindungi `usulan_id`).
    for induk, daftar_kunci in kunci_periodik_per_induk.items():
        if induk not in teks_tahunan_lama or all(kunci in konflik for kunci in daftar_kunci):
            continue
        id_indikator, tahun, jenis = induk
        repo_tata_kelola.catat_perubahan(
            session,
            pengguna_id=pengguna_id,
            id_indikator=id_indikator,
            field=f"nilai:{tahun}:{jenis}",
            nilai_lama=str(teks_tahunan_lama[induk]),
            nilai_baru=None,
            sumber_perubahan="unggah",
            referensi_id=str(unggahan.id),
        )

    repo_tata_kelola.catat_aktivitas(
        session,
        pengguna_id=pengguna_id,
        aksi="unggahan_disetujui",
        objek_tipe="unggahan_excel",
        objek_id=str(unggahan.id),
        detail={
            "nilai_dimuat": hasil["nilai_indikator"],
            "nilai_dilindungi": hasil["nilai_dilewati"],
        },
    )

    # Ringkasan diff yang tersimpan ditimpa dengan angka yang BENAR-BENAR
    # diterapkan. Kolomnya sudah ada (TEXT), jadi log riwayat bisa menampilkan
    # hasil nyata tanpa perlu migrasi kolom baru.
    unggahan.ringkasan_diff = ringkasan_diff_json(
        {
            **json.loads(unggahan.ringkasan_diff or "{}"),
            "diterapkan": {
                "indikator": hasil["indikator"],
                "nilai_dimuat": hasil["nilai_indikator"],
                "nilai_dilindungi": hasil["nilai_dilewati"],
            },
        }
    )
    unggahan.status = StatusUnggahan.DISETUJUI
    unggahan.disetujui_pada = datetime.now(UTC)
    repo_tata_kelola.gugurkan_unggahan_lebih_lama(session, unggahan.id, unggahan.disetujui_pada)
    return hasil["nilai_indikator"]


def tolak(session: Session, unggahan: Any, *, alasan: str | None, pengguna_id: int | None) -> Penolakan | None:
    """Tutup unggahan yang tidak jadi dimuat; tanpa ini ia menggantung selamanya."""
    alasan_bersih = (alasan or "").strip()
    if not alasan_bersih:
        return Penolakan(422, "Alasan penolakan wajib diisi")
    repo_tata_kelola.tolak_unggahan(unggahan, alasan=alasan_bersih, waktu=datetime.now(UTC))
    repo_tata_kelola.catat_aktivitas(
        session,
        pengguna_id=pengguna_id,
        aksi="unggahan_ditolak",
        objek_tipe="unggahan_excel",
        objek_id=str(unggahan.id),
        detail={"alasan": alasan_bersih},
    )
    session.commit()
    return None


def _baris_riwayat(baris: Any, username: str | None) -> dict[str, Any]:
    """Satu baris log: waktu unggah, waktu penerapan, dan apa yang berubah.

    Angka diambil dari blok `diterapkan` yang ditulis `terapkan()`; selama
    unggahan belum disetujui, blok itu belum ada dan angkanya None.
    """
    try:
        ringkasan = json.loads(baris.ringkasan_diff or "{}")
    except ValueError:
        ringkasan = {}
    diterapkan = ringkasan.get("diterapkan") or {}
    return {
        "id": baris.id,
        "nama_file_asli": baris.nama_file_asli,
        "status": baris.status,
        "diunggah_pada": baris.dibuat_pada,
        "diterapkan_pada": baris.disetujui_pada,
        "nilai_dimuat": diterapkan.get("nilai_dimuat"),
        "nilai_dilindungi": diterapkan.get("nilai_dilindungi"),
        "indikator_baru": diterapkan.get("indikator"),
        "oleh": username,
        "alasan_penolakan": baris.alasan_penolakan,
        "ditolak_pada": baris.ditolak_pada,
    }


def riwayat(session: Session, batas: int = 10) -> dict[str, Any]:
    """Muatan `GET /admin/unggah` — perakitan bentuk respons ada di sini, bukan router."""
    return {
        "data": [
            _baris_riwayat(baris, username) for baris, username in repo_tata_kelola.daftar_unggahan(session, batas)
        ]
    }


def ringkasan_diff_json(diff: dict[str, Any]) -> str:
    return json.dumps(diff, ensure_ascii=False)
