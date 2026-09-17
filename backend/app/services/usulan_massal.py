"""Usulan massal operator: template, unggah + diff, dan satu keputusan verifikasi.

Satu berkas 'Pemenuhan Data' = satu unit usulan. Nilai TIDAK difan-out ke
`usulan_nilai`; pratinjau mem-parse arsip saat unggah dan keputusan mem-parse
ulang arsip yang sama — persis siklus `services/unggahan.py`, hanya saja
wilayahnya milik operator dan penerapannya lewat keputusan verifikator, bukan
persetujuan admin.

Berbeda dari unggahan admin yang memblokir nilai hasil verifikasi: di sini
nilai lama yang berasal dari usulan dilaporkan beserta asalnya di pratinjau,
lalu tetap boleh ditimpa. Koreksi atas koreksi itu sah — verifikator yang
menilai, bukan aturan otomatis.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from datetime import UTC, datetime
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from sqlalchemy.orm import Session

from ..models import KODE_PROVINSI, StatusVerifikasi
from ..repositories import indikator as repo_indikator
from ..repositories import nilai as repo_nilai
from ..repositories import tata_kelola as repo_tata_kelola
from . import Penolakan
from . import bukti as svc_bukti
from . import unggahan as svc_unggahan

# Kunci nilai tahunan satu wilayah: (id_indikator, tahun, jenis).
KunciNilai = tuple[str, int, str]

# Prefiks folder bukti; memisahkan penomoran batch dari usulan satuan.
PREFIKS_BUKTI = "massal-"

# Provenance yang tercatat di `log_perubahan.sumber_perubahan`.
SUMBER_PERUBAHAN = "unggah_massal"


class BerkasTidakValid(Exception):
    """Berkas usulan massal tidak dapat diproses."""


def _konfigurasi_pemenuhan() -> Any:
    from src.etl.config import bawaan

    konfig = bawaan().pemenuhan
    if konfig is None:  # pragma: no cover - konfigurasi bawaan selalu memuatnya
        raise BerkasTidakValid("Konfigurasi workbook tidak memuat bagian 'pemenuhan'")
    return konfig


def _baris_header(konfig: Any) -> tuple[list[Any], list[Any]]:
    """Dua baris header template, disusun dari peta kolom yang sama dengan parser.

    Template dan parser wajib memakai satu sumber kebenaran: bila urutan grup
    di `workbook.yaml` berubah, berkas yang diunduh operator ikut berubah tanpa
    menyentuh kode ini.
    """
    label = [
        konfig.kolom["id_indikator"],
        konfig.kolom["nama"],
        konfig.kolom["ketersediaan"],
        konfig.kolom["sumber"],
    ]
    atas: list[Any] = list(label)
    bawah: list[Any] = [None] * len(label)
    for grup in konfig.grup:
        lebar = len(grup.tahun) + (1 if grup.kolom_akhir_label else 0)
        atas.extend([grup.label] + [None] * (lebar - 1))
        bawah.extend(list(grup.tahun))
        if grup.kolom_akhir_label:
            bawah.append(grup.kolom_akhir_label)
    return atas, bawah


def periksa_wilayah_massal(wilayah_kode: str) -> Penolakan | None:
    """Pemenuhan Data adalah berkas kab/kota (workbook.yaml bagian `pemenuhan`).

    Nilai massal masuk tanpa `usulan_id`, jadi angka provinsi yang lewat jalur
    ini kehilangan perlindungan dari unggahan Excel admin. Operator provinsi
    mengirim angkanya lewat usulan tunggal, yang tercatat asal usulannya.
    """
    if wilayah_kode == KODE_PROVINSI:
        return Penolakan(422, "Usulan massal hanya untuk kabupaten/kota; angka provinsi dikirim lewat usulan tunggal")
    return None


def susun_template(session: Session, wilayah_kode: str) -> bytes:
    """Sheet tunggal bernama kode wilayah, indikator terverifikasi ter-prefill."""
    konfig = _konfigurasi_pemenuhan()
    atas, bawah = _baris_header(konfig)
    wb = Workbook()
    ws = wb.active
    ws.title = wilayah_kode
    ws.append(atas)
    ws.append(bawah)
    kosong = [None] * (len(atas) - 2)
    for item in repo_indikator.daftar_terverifikasi(session):
        ws.append([item.id_indikator, item.nama_indikator, *kosong])
    buffer = BytesIO()
    wb.save(buffer)
    wb.close()
    return buffer.getvalue()


def susun_diff_memori(
    lama: dict[KunciNilai, float | None],
    baru: dict[KunciNilai, float | None],
    asal: dict[KunciNilai, str | None],
) -> dict[str, Any]:
    """Diff murni: nilai baru, dan nilai berubah beserta asal nilai lamanya.

    Hanya kunci yang ada di berkas yang ditelusuri. Nilai lama yang tidak
    disebut berkas memang tidak disentuh penerapan, jadi melaporkannya sebagai
    "berubah menjadi kosong" akan menyesatkan verifikator.
    """
    berubah: list[dict[str, Any]] = []
    baru_lis: list[dict[str, Any]] = []
    for kunci in sorted(baru):
        nilai_baru = baru[kunci]
        id_indikator, tahun, jenis = kunci
        if kunci not in lama:
            baru_lis.append({"id": id_indikator, "tahun": tahun, "jenis": jenis, "nilai": nilai_baru})
            continue
        nilai_lama = lama[kunci]
        if nilai_lama == nilai_baru:
            continue
        berubah.append(
            {
                "id": id_indikator,
                "tahun": tahun,
                "jenis": jenis,
                "lama": nilai_lama,
                "baru": nilai_baru,
                "asal": asal.get(kunci),
            }
        )
    return {"nilai_baru": baru_lis, "nilai_berubah": berubah}


def _dataset_dari_arsip(path: str | Path, wilayah_kode: str, nama_asli: str) -> dict[str, Any]:
    """Baca ulang berkas arsip menjadi dataset tervalidasi."""
    from src.etl.database import DatasetTidakValid
    from src.etl.transform.pemenuhan import transformasi_pemenuhan

    try:
        isi = Path(path).read_bytes()
    except OSError as exc:
        raise BerkasTidakValid(f"Arsip usulan massal tidak dapat dibaca: {exc}") from exc
    try:
        return transformasi_pemenuhan(isi, wilayah_kode, nama_asli)
    except DatasetTidakValid as exc:
        raise BerkasTidakValid(str(exc)) from exc


def _validasi_indikator_dikenal(session: Session, dataset: dict[str, Any]) -> None:
    semua_id = {b["id"] for b in dataset["nilai"]} | {b["id"] for b in dataset["ketersediaan"]}
    asing = sorted(iid for iid in semua_id if not repo_indikator.ada(session, iid))
    if asing:
        raise BerkasTidakValid(f"ID indikator tidak dikenal: {', '.join(asing)}")


def _validasi_berisi(dataset: dict[str, Any], wilayah_kode: str) -> None:
    """Sheet wilayah lain terbaca sebagai dataset kosong; itu berkas yang keliru."""
    if not dataset["nilai"] and not dataset["ketersediaan"]:
        raise BerkasTidakValid(
            f"Berkas tidak memuat satu pun baris untuk wilayah {wilayah_kode}; "
            f"pastikan sheet '{wilayah_kode}' ada dan terisi"
        )


def _nilai_wilayah_berlaku(
    session: Session, wilayah_kode: str
) -> tuple[dict[KunciNilai, float | None], dict[KunciNilai, str | None]]:
    lama: dict[KunciNilai, float | None] = {}
    asal: dict[KunciNilai, str | None] = {}
    for baris in repo_nilai.semua_nilai_wilayah(session, wilayah_kode):
        kunci = (baris.id_indikator, baris.tahun, baris.jenis)
        lama[kunci] = baris.nilai
        if baris.usulan_id:
            asal[kunci] = f"usulan#{baris.usulan_id}"
    return lama, asal


def _susun_diff(session: Session, dataset: dict[str, Any], wilayah_kode: str) -> dict[str, Any]:
    lama, asal = _nilai_wilayah_berlaku(session, wilayah_kode)
    baru: dict[KunciNilai, float | None] = {(b["id"], b["tahun"], b["jenis"]): b["nilai"] for b in dataset["nilai"]}
    diff = susun_diff_memori(lama, baru, asal)
    diff["wilayah"] = wilayah_kode
    diff["ketersediaan_baru"] = dataset["ketersediaan"]
    diff["ringkasan"] = {
        "baris": len({b["id"] for b in dataset["nilai"]} | {b["id"] for b in dataset["ketersediaan"]}),
        "nilai": len(baru),
        "berubah": len(diff["nilai_berubah"]),
        "ketersediaan": len(dataset["ketersediaan"]),
    }
    return diff


def unggah(
    session: Session,
    *,
    isi: bytes,
    nama_asli: str,
    wilayah_kode: str,
    pengusul_id: int,
    lampiran: Sequence[svc_bukti.Lampiran],
) -> dict[str, Any]:
    """Arsipkan berkas, susun pratinjau diff, lalu simpan batch beserta buktinya.

    Pemanggil bertanggung jawab memvalidasi lampiran (`bukti.periksa_lampiran`)
    dan ekstensi berkas lebih dulu.
    """
    arsip = svc_unggahan.arsipkan(isi)
    dataset = _dataset_dari_arsip(arsip, wilayah_kode, nama_asli)
    _validasi_berisi(dataset, wilayah_kode)
    _validasi_indikator_dikenal(session, dataset)
    diff = _susun_diff(session, dataset, wilayah_kode)

    massal = repo_tata_kelola.catat_usulan_massal(
        session,
        pengusul_id=pengusul_id,
        wilayah_kode=wilayah_kode,
        nama_file_asli=nama_asli,
        path_arsip=str(arsip),
        checksum_sha256=sha256(isi).hexdigest(),
        ringkasan_diff=json.dumps(diff, ensure_ascii=False),
    )
    for berkas in lampiran:
        siap = svc_bukti.simpan(massal.id, berkas.nama_file, berkas.isi, berkas.mime_type, PREFIKS_BUKTI)
        repo_tata_kelola.catat_bukti_massal(
            session,
            massal_id=massal.id,
            nama_file=siap.nama_file,
            path_file=str(siap.path_file),
            mime_type=siap.mime_type,
            ukuran=siap.ukuran,
            checksum_sha256=siap.checksum_sha256,
        )
    repo_tata_kelola.catat_aktivitas(
        session,
        pengguna_id=pengusul_id,
        aksi="KIRIM_USULAN_MASSAL",
        objek_tipe="usulan_massal",
        objek_id=str(massal.id),
        detail={
            "wilayah": wilayah_kode,
            "nilai": diff["ringkasan"]["nilai"],
            "jumlah_bukti": len(lampiran),
        },
    )
    session.commit()
    return {"id": massal.id, "diff": diff}


def _terapkan(session: Session, massal: Any, verifikator_id: int, waktu: datetime) -> None:
    """Muat seluruh nilai dan ketersediaan berkas ke tabel fakta."""
    dataset = _dataset_dari_arsip(massal.path_arsip, massal.wilayah_kode, massal.nama_file_asli)
    _validasi_indikator_dikenal(session, dataset)
    for baris in dataset["nilai"]:
        field = "nilai:{tahun}:{jenis}".format(tahun=baris["tahun"], jenis=baris["jenis"])
        _, nilai_lama = repo_nilai.upsert(
            session,
            id_indikator=baris["id"],
            wilayah_kode=massal.wilayah_kode,
            tahun=baris["tahun"],
            jenis=baris["jenis"],
            periode=None,
            nilai=baris["nilai"],
            sumber=baris["sumber"],
            usulan_id=None,
            status_verifikasi=StatusVerifikasi.DISETUJUI,
            diverifikasi_pada=waktu,
        )
        if nilai_lama == baris["nilai"]:
            # Nilai sama dan baris tidak ditulis ulang: log perubahan hanya akan
            # mencatat "berubah" dari X ke X — persis yang tidak boleh
            # ditampilkan sebagai jejak audit.
            continue
        repo_tata_kelola.catat_perubahan(
            session,
            pengguna_id=verifikator_id,
            id_indikator=baris["id"],
            field=field,
            nilai_lama=None if nilai_lama is None else str(nilai_lama),
            nilai_baru=str(baris["nilai"]),
            sumber_perubahan=SUMBER_PERUBAHAN,
            referensi_id=str(massal.id),
        )
    for baris in dataset["ketersediaan"]:
        repo_tata_kelola.upsert_ketersediaan_wilayah(
            session,
            id_indikator=baris["id"],
            wilayah_kode=massal.wilayah_kode,
            status=baris["status"],
            sumber=baris["sumber"],
            waktu=waktu,
        )


def putuskan(
    session: Session,
    massal: Any,
    *,
    keputusan: str,
    alasan: str | None,
    verifikator_id: int,
) -> None:
    """Terapkan satu keputusan atas seluruh isi berkas dalam satu transaksi.

    Pemanggil bertanggung jawab menjalankan `verifikasi.periksa_keputusan`
    lebih dulu; fungsi ini hanya menulis.
    """
    waktu = datetime.now(UTC)
    if keputusan == StatusVerifikasi.DISETUJUI:
        _terapkan(session, massal, verifikator_id, waktu)
    repo_tata_kelola.putuskan_usulan_massal(
        massal,
        keputusan=keputusan,
        alasan=alasan,
        verifikator_id=verifikator_id,
        waktu=waktu,
    )
    repo_tata_kelola.catat_aktivitas(
        session,
        pengguna_id=verifikator_id,
        aksi="SETUJUI_USULAN_MASSAL" if keputusan == StatusVerifikasi.DISETUJUI else "TOLAK_USULAN_MASSAL",
        objek_tipe="usulan_massal",
        objek_id=str(massal.id),
        detail={"wilayah": massal.wilayah_kode, "alasan": alasan},
    )
    session.commit()


def _diff_tersimpan(massal: Any) -> dict[str, Any]:
    """Ringkasan diff apa adanya; bentuknya dijaga agar skema respons selalu terisi."""
    try:
        diff = json.loads(massal.ringkasan_diff or "{}")
    except ValueError:  # pragma: no cover - kolom hanya diisi modul ini
        diff = {}
    diff.setdefault("wilayah", massal.wilayah_kode)
    diff.setdefault("nilai_baru", [])
    diff.setdefault("nilai_berubah", [])
    diff.setdefault("ketersediaan_baru", [])
    diff.setdefault("ringkasan", {"baris": 0, "nilai": 0, "berubah": 0, "ketersediaan": 0})
    return diff


def riwayat(session: Session, *, pengusul_id: int | None) -> dict[str, Any]:
    """Muatan `GET /usulan-massal` — bentuk respons dirakit di sini, bukan router."""
    return {
        "data": [
            {
                "id": massal.id,
                "wilayah_kode": massal.wilayah_kode,
                "nama_file_asli": massal.nama_file_asli,
                "status": massal.status,
                "diunggah_pada": massal.dibuat_pada,
                "diputus_pada": massal.diputus_pada,
                "jumlah_bukti": len(repo_tata_kelola.daftar_bukti_massal(session, massal.id)),
                "ringkasan": _diff_tersimpan(massal)["ringkasan"],
                "alasan_penolakan": massal.alasan_penolakan,
                "oleh": username,
            }
            for massal, username in repo_tata_kelola.daftar_usulan_massal(session, pengusul_id=pengusul_id)
        ]
    }


def detail(session: Session, massal_id: int) -> dict[str, Any] | None:
    """Detail satu batch beserta pratinjau diff-nya; None bila tidak ada."""
    massal = repo_tata_kelola.ambil_usulan_massal(session, massal_id)
    if massal is None:
        return None
    return {
        "id": massal.id,
        "wilayah_kode": massal.wilayah_kode,
        "nama_file_asli": massal.nama_file_asli,
        "status": massal.status,
        "alasan_penolakan": massal.alasan_penolakan,
        "diff": _diff_tersimpan(massal),
    }


def daftar_bukti(session: Session, massal_id: int) -> dict[str, Any]:
    """Metadata bukti satu batch; isi berkasnya diunduh lewat endpoint terpisah."""
    return {"data": svc_bukti.ringkas(repo_tata_kelola.daftar_bukti_massal(session, massal_id))}
