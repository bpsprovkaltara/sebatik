"""Endpoint usulan massal operator: template, unggah, riwayat, dan verifikasi.

Satu berkas "Pemenuhan Data" berjalan sebagai satu unit: satu pratinjau diff,
satu keputusan verifikator. Aturan siapa boleh memutuskan apa dipinjam utuh
dari `services/verifikasi.py` supaya kedua antrean tidak menyimpang.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..deps import get_session, id_terautentikasi, wajib_peran
from ..models import Peran
from ..repositories import tata_kelola as repo_tata_kelola
from ..repositories.pengguna import ProfilPengguna
from ..schemas.umum import StatusResponse
from ..schemas.usulan_massal import (
    DaftarBuktiMassalResponse,
    DaftarMassalResponse,
    DetailMassalResponse,
    MassalDibuatResponse,
)
from ..services import bukti as svc_bukti
from ..services import unggahan as svc_unggahan
from ..services import usulan_massal as svc
from ..services import verifikasi as svc_verifikasi

router = APIRouter(prefix="/api/v1/usulan-massal", tags=["usulan-massal"])

hanya_operator = wajib_peran(Peran.OPERATOR)
boleh_melihat = wajib_peran(Peran.ADMIN, Peran.OPERATOR, Peran.VERIFIKATOR)
boleh_memutuskan = wajib_peran(Peran.VERIFIKATOR)

MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _wilayah_operator(pengguna: ProfilPengguna) -> str:
    """Operator tanpa wilayah tidak punya sheet; operator provinsi tidak memakai jalur massal."""
    if not pengguna.wilayah_kode:
        raise HTTPException(422, "Akun operator belum terikat ke satu wilayah")
    penolakan = svc.periksa_wilayah_massal(pengguna.wilayah_kode)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
    return pengguna.wilayah_kode


def _massal_dapat_diakses(session: Session, pengguna: ProfilPengguna, massal_id: int):
    massal = repo_tata_kelola.ambil_usulan_massal(session, massal_id)
    if massal is None:
        raise HTTPException(404, "Usulan massal tidak ditemukan")
    if pengguna.peran == Peran.OPERATOR and massal.pengusul_id != pengguna.id:
        raise HTTPException(403, "Usulan massal bukan milik Anda")
    return massal


# `/template` didaftarkan sebelum `/{massal_id}` supaya tidak tertangkap
# parameter jalur bertipe int.
@router.get("/template")
def unduh_template(
    pengguna: ProfilPengguna = Depends(hanya_operator),
    session: Session = Depends(get_session),
) -> Response:
    wilayah = _wilayah_operator(pengguna)
    berkas = svc.susun_template(session, wilayah)
    return Response(
        content=berkas,
        media_type=MIME_XLSX,
        headers={"Content-Disposition": f'attachment; filename="pemenuhan-{wilayah}.xlsx"'},
    )


@router.post("", response_model=MassalDibuatResponse)
async def unggah_massal(
    berkas: UploadFile = File(...),
    bukti: list[UploadFile] | None = File(None),
    pengguna: ProfilPengguna = Depends(hanya_operator),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    wilayah = _wilayah_operator(pengguna)
    if svc_unggahan.berekstensi_xls_lama(berkas.filename):
        raise HTTPException(422, "Format .xls lama tidak didukung; simpan ulang sebagai .xlsx")
    if not svc_unggahan.berekstensi_excel(berkas.filename):
        raise HTTPException(422, "Hanya berkas Excel .xlsx")
    isi = await berkas.read()
    if not svc_unggahan.ukuran_wajar(len(isi)):
        raise HTTPException(413, "File melebihi 30 MB")

    lampiran = [
        svc_bukti.Lampiran(nama_file=file.filename, isi=await file.read(), mime_type=file.content_type)
        for file in (bukti or [])
    ]
    ditolak = svc_bukti.periksa_lampiran(lampiran)
    if ditolak:
        raise HTTPException(ditolak.kode, ditolak.pesan)

    try:
        return svc.unggah(
            session,
            isi=isi,
            nama_asli=berkas.filename or "pemenuhan.xlsx",
            wilayah_kode=wilayah,
            pengusul_id=id_terautentikasi(pengguna),
            lampiran=lampiran,
        )
    except svc.BerkasTidakValid as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("", response_model=DaftarMassalResponse)
def daftar_massal(
    pengguna: ProfilPengguna = Depends(boleh_melihat),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    # Verifikator di luar provinsi tidak berwenang memutuskan apa pun, jadi
    # antreannya kosong — aturan yang sama dipakai `routers/usulan.py`.
    if pengguna.peran == Peran.VERIFIKATOR and pengguna.wilayah_kode != svc_verifikasi.KODE_PROVINSI:
        return {"data": []}
    return svc.riwayat(session, pengusul_id=pengguna.id if pengguna.peran == Peran.OPERATOR else None)


@router.get("/{massal_id}", response_model=DetailMassalResponse)
def detail_massal(
    massal_id: int,
    pengguna: ProfilPengguna = Depends(boleh_melihat),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    _massal_dapat_diakses(session, pengguna, massal_id)
    hasil = svc.detail(session, massal_id)
    if hasil is None:  # pragma: no cover - sudah dijamin pemeriksaan di atas
        raise HTTPException(404, "Usulan massal tidak ditemukan")
    return hasil


@router.get("/{massal_id}/bukti", response_model=DaftarBuktiMassalResponse)
def daftar_bukti_massal(
    massal_id: int,
    pengguna: ProfilPengguna = Depends(boleh_melihat),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    _massal_dapat_diakses(session, pengguna, massal_id)
    return svc.daftar_bukti(session, massal_id)


@router.get("/{massal_id}/bukti/{bukti_id}")
def lihat_bukti_massal(
    massal_id: int,
    bukti_id: int,
    pengguna: ProfilPengguna = Depends(boleh_melihat),
    session: Session = Depends(get_session),
) -> FileResponse:
    _massal_dapat_diakses(session, pengguna, massal_id)
    bukti = repo_tata_kelola.ambil_bukti_massal(session, massal_id, bukti_id)
    if bukti is None:
        raise HTTPException(404, "Bukti dukung tidak ditemukan")

    path = svc_bukti.path_boleh_dibaca(bukti.path_file)
    if path is None or not path.exists():
        raise HTTPException(410, "File bukti dukung tidak tersedia di penyimpanan")
    return FileResponse(
        path,
        media_type=bukti.mime_type or "application/octet-stream",
        filename=bukti.nama_file,
        content_disposition_type="inline",
    )


@router.post("/{massal_id}/verifikasi", response_model=StatusResponse)
def verifikasi_massal(
    massal_id: int,
    keputusan: str = Form(...),
    alasan: str | None = Form(None),
    pengguna: ProfilPengguna = Depends(boleh_memutuskan),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    massal = repo_tata_kelola.ambil_usulan_massal_menunggu(session, massal_id)
    if massal is None:
        raise HTTPException(404, "Usulan massal tidak ditemukan")

    verifikator_id = id_terautentikasi(pengguna)
    penolakan = svc_verifikasi.periksa_keputusan(
        keputusan=keputusan,
        alasan=alasan,
        peran_verifikator=pengguna.peran,
        wilayah_verifikator=pengguna.wilayah_kode,
        pengusul_id=massal.pengusul_id,
        verifikator_id=verifikator_id,
    )
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)

    try:
        svc.putuskan(session, massal, keputusan=keputusan, alasan=alasan, verifikator_id=verifikator_id)
    except svc.BerkasTidakValid as exc:
        raise HTTPException(409, str(exc)) from exc
    return {"status": keputusan}
