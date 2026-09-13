"""Alur penuh service usulan massal: unggah -> pratinjau -> keputusan."""

from __future__ import annotations

import io

import pytest
from openpyxl import Workbook, load_workbook

from backend.app.config import settings
from backend.app.models import (
    Indikator,
    KetersediaanWilayah,
    Pengguna,
    Peran,
    StatusVerifikasi,
)
from backend.app.repositories import nilai as repo_nilai
from backend.app.repositories import tata_kelola as repo
from backend.app.services import bukti as svc_bukti
from backend.app.services import usulan_massal as svc

BULUNGAN = "6501"


def _workbook(nilai_2024: float | str | None = 209.057, sheet_nama: str = BULUNGAN) -> bytes:
    """Replika berkas nyata: header dua tingkat, satu sheet per wilayah."""
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_nama
    ws.append(
        [
            "ID Indikator",
            "Nama Indikator",
            "Ketersediaan Data",
            "Sumber Data",
            "Realisasi",
            None,
            None,
            None,
            None,
            "Target",
            None,
            None,
            None,
            None,
            None,
        ]
    )
    ws.append([None, None, None, None, 2021, 2022, 2023, 2024, 2025, 2025, 2026, 2027, 2028, 2029, "Target 2045"])
    ws.append(
        ["ISV-001", "PDRB per Kapita", "Tersedia", "BPS", None, None, None, nilai_2024, None, 334.38]
        + [None] * 4
        + [400.0]
    )
    ws.append(["ISV-002", "Indeks Biru", "Tidak Tersedia", None] + [None] * 11)
    buffer = io.BytesIO()
    wb.save(buffer)
    wb.close()
    return buffer.getvalue()


def _lampiran():
    return [svc_bukti.Lampiran(nama_file="b.pdf", isi=b"%PDF-faux", mime_type="application/pdf")]


@pytest.fixture
def penyimpanan(tmp_path, monkeypatch):
    """Arsip dan bukti ditulis ke direktori sementara, bukan ke data/ repo."""
    monkeypatch.setattr(settings, "archive_dir", tmp_path / "arsip")
    monkeypatch.setattr(settings, "evidence_dir", tmp_path / "bukti")
    return tmp_path


@pytest.fixture
def akun(session):
    """Satu operator, satu verifikator, dan dua indikator terverifikasi."""
    operator = Pengguna(
        username="operator.6501.uji",
        nama="Operator Bulungan",
        password_hash="x" * 60,
        peran=Peran.OPERATOR,
        wilayah_kode=BULUNGAN,
        harus_ganti_password=False,
    )
    verifikator = Pengguna(
        username="verifikator.65.uji",
        nama="Verifikator Provinsi",
        password_hash="x" * 60,
        peran=Peran.VERIFIKATOR,
        wilayah_kode="65",
        harus_ganti_password=False,
    )
    session.add_all([operator, verifikator])
    session.add_all(
        [
            Indikator(
                id_indikator="ISV-001",
                kategori="ISV",
                nomor=1,
                nama_indikator="PDRB per Kapita",
                is_proxy=False,
                arah_baik_terverifikasi=False,
                status_verifikasi=StatusVerifikasi.DISETUJUI,
            ),
            Indikator(
                id_indikator="ISV-002",
                kategori="ISV",
                nomor=2,
                nama_indikator="Indeks Biru",
                is_proxy=False,
                arah_baik_terverifikasi=False,
                status_verifikasi=StatusVerifikasi.DISETUJUI,
            ),
        ]
    )
    session.flush()
    return operator, verifikator


def _unggah(session, operator, isi=None, nama="pemenuhan.xlsx"):
    return svc.unggah(
        session,
        isi=isi if isi is not None else _workbook(),
        nama_asli=nama,
        wilayah_kode=BULUNGAN,
        pengusul_id=operator.id,
        lampiran=_lampiran(),
    )


def test_template_berisi_sheet_wilayah_dan_indikator(session, akun, penyimpanan):
    berkas = svc.susun_template(session, BULUNGAN)
    wb = load_workbook(io.BytesIO(berkas))
    try:
        assert wb.sheetnames == [BULUNGAN]
        baris = [tuple(b) for b in wb[BULUNGAN].iter_rows(values_only=True)]
    finally:
        wb.close()
    assert baris[0][0] == "ID Indikator"
    assert baris[1][-1] == "Target 2045"
    assert {b[0] for b in baris[2:]} == {"ISV-001", "ISV-002"}


def test_unggah_mencatat_batch_dan_diff(session, akun, penyimpanan):
    operator, _ = akun
    hasil = _unggah(session, operator)
    assert hasil["diff"]["wilayah"] == BULUNGAN
    assert hasil["diff"]["ringkasan"]["nilai"] == 3  # realisasi 2024, target 2025, target 2045
    assert hasil["diff"]["ringkasan"]["ketersediaan"] == 2
    massal = repo.ambil_usulan_massal(session, hasil["id"])
    assert massal.status == "MENUNGGU_VERIFIKASI"
    assert len(repo.daftar_bukti_massal(session, hasil["id"])) == 1


def test_setujui_memuat_nilai_dan_ketersediaan(session, akun, penyimpanan):
    operator, verifikator = akun
    hasil = _unggah(session, operator)
    svc.putuskan(
        session,
        repo.ambil_usulan_massal(session, hasil["id"]),
        keputusan=StatusVerifikasi.DISETUJUI,
        alasan=None,
        verifikator_id=verifikator.id,
    )
    nilai = {(b.id_indikator, b.tahun, b.jenis): b.nilai for b in repo_nilai.semua_nilai_wilayah(session, BULUNGAN)}
    assert nilai[("ISV-001", 2024, "realisasi")] == 209.057
    assert nilai[("ISV-001", 2025, "target")] == 334.38
    assert nilai[("ISV-001", 2045, "target")] == 400.0
    ket = session.get(KetersediaanWilayah, ("ISV-001", BULUNGAN))
    assert ket.status == "TERSEDIA"
    assert session.get(KetersediaanWilayah, ("ISV-002", BULUNGAN)).status == "TIDAK_TERSEDIA"


def test_batch_kedua_mengoreksi_nilai_pertama(session, akun, penyimpanan):
    operator, verifikator = akun
    pertama = _unggah(session, operator, _workbook(nilai_2024=209.057), "a.xlsx")
    svc.putuskan(
        session,
        repo.ambil_usulan_massal(session, pertama["id"]),
        keputusan=StatusVerifikasi.DISETUJUI,
        alasan=None,
        verifikator_id=verifikator.id,
    )
    kedua = _unggah(session, operator, _workbook(nilai_2024=222.0), "b.xlsx")
    assert kedua["diff"]["ringkasan"]["berubah"] >= 1  # pratinjau melaporkan koreksi
    svc.putuskan(
        session,
        repo.ambil_usulan_massal(session, kedua["id"]),
        keputusan=StatusVerifikasi.DISETUJUI,
        alasan=None,
        verifikator_id=verifikator.id,
    )
    nilai = {(b.id_indikator, b.tahun): b.nilai for b in repo_nilai.semua_nilai_wilayah(session, BULUNGAN)}
    assert nilai[("ISV-001", 2024)] == 222.0


def test_tolak_tidak_mengubah_nilai(session, akun, penyimpanan):
    operator, verifikator = akun
    hasil = _unggah(session, operator)
    svc.putuskan(
        session,
        repo.ambil_usulan_massal(session, hasil["id"]),
        keputusan=StatusVerifikasi.DITOLAK,
        alasan="angka tidak cocok dengan publikasi",
        verifikator_id=verifikator.id,
    )
    assert repo_nilai.semua_nilai_wilayah(session, BULUNGAN) == []
    detail = svc.detail(session, hasil["id"])
    assert detail["status"] == "DITOLAK"
    assert detail["alasan_penolakan"]


@pytest.mark.kasus("KB-42")
def test_sheet_wilayah_lain_ditolak_dengan_pesan_wilayah(session, akun, penyimpanan):
    operator, _ = akun
    with pytest.raises(svc.BerkasTidakValid, match=BULUNGAN):
        _unggah(session, operator, _workbook(sheet_nama="6502"))


@pytest.mark.kasus("KB-42")
def test_indikator_tak_dikenal_ditolak(session, akun, penyimpanan):
    operator, _ = akun
    wb = Workbook()
    ws = wb.active
    ws.title = BULUNGAN
    ws.append(["ID Indikator", "Nama Indikator", "Ketersediaan Data", "Sumber Data", "Realisasi"])
    ws.append([None, None, None, None, 2021])
    ws.append(["ISV-777", "Indikator Hantu", "Tersedia", "BPS", 1.0])
    buffer = io.BytesIO()
    wb.save(buffer)
    wb.close()
    with pytest.raises(svc.BerkasTidakValid, match="ISV-777"):
        _unggah(session, operator, buffer.getvalue())


def test_riwayat_menyaring_pengusul(session, akun, penyimpanan):
    operator, _ = akun
    _unggah(session, operator)
    milik = svc.riwayat(session, pengusul_id=operator.id)["data"]
    assert len(milik) == 1
    assert milik[0]["oleh"] == "operator.6501.uji"
    assert milik[0]["jumlah_bukti"] == 1
    assert svc.riwayat(session, pengusul_id=operator.id + 999)["data"] == []
    assert len(svc.riwayat(session, pengusul_id=None)["data"]) == 1


def test_daftar_bukti_tanpa_checksum(session, akun, penyimpanan):
    operator, _ = akun
    hasil = _unggah(session, operator)
    data = svc.daftar_bukti(session, hasil["id"])["data"]
    assert [b["nama_file"] for b in data] == ["b.pdf"]
    assert "checksum_sha256" not in data[0]


def test_detail_batch_tidak_ada(session, akun, penyimpanan):
    assert svc.detail(session, 999_999) is None
