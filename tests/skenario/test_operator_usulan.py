"""Skenario operator (dan admin) mengirim usulan nilai tunggal."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from backend.app.config import settings
from backend.app.models import JenisNilai, LogPerubahan, NilaiIndikator

from .aktor import harus
from .benih import BULUNGAN, MALINAU, PROVINSI
from .berkas import PNG_MINI, bukti_pdf


def _baris_usulan(aktor, usulan_id: int) -> dict:
    return next(baris for baris in aktor.daftar_usulan() if baris["id"] == usulan_id)


@pytest.mark.kasus("KB-28")
@pytest.mark.parametrize("jenis", ["realisasi", "target"])
def test_operator_terkunci_ke_wilayahnya_sendiri(operator, jenis):
    respons = harus(operator.kirim_usulan("ISV-001", jenis=jenis, wilayah_kode=MALINAU), 200)
    assert respons.json()["status"] == "MENUNGGU_VERIFIKASI"
    assert _baris_usulan(operator, respons.json()["id"])["wilayah_kode"] == BULUNGAN


@pytest.mark.kasus("KB-29")
def test_bukti_berformat_asing_ditolak(operator):
    respons = operator.kirim_usulan(bukti=[("catatan.txt", b"teks biasa", "text/plain")])
    assert respons.status_code == 422


@pytest.mark.kasus("KB-29")
def test_bukti_melebihi_batas_ukuran_413(operator, monkeypatch):
    monkeypatch.setattr(settings, "max_bukti_bytes", 4)
    assert operator.kirim_usulan(bukti=[bukti_pdf()]).status_code == 413


@pytest.mark.kasus("KB-29")
def test_beberapa_bukti_sekaligus_diterima(operator):
    respons = harus(operator.kirim_usulan(bukti=[bukti_pdf(), ("foto.png", PNG_MINI, "image/png")]), 200)
    assert respons.json()["jumlah_bukti"] == 2


@pytest.mark.kasus("KB-31")
def test_mime_klien_dipercaya_tetapi_disajikan_nosniff(operator):
    # Dikunci (spec KB-31): isi tidak dicocokkan dengan klaim MIME, tetapi
    # `nosniff` mencegah peramban menafsirkannya sebagai HTML.
    palsu = ("gambar.png", b"<html>bukan gambar</html>", "image/png")
    usulan_id = harus(operator.kirim_usulan(bukti=[palsu]), 200).json()["id"]
    daftar = harus(operator.get(f"/api/v1/admin/usulan/{usulan_id}/bukti"), 200).json()["data"]
    berkas = harus(operator.get(f"/api/v1/admin/usulan/{usulan_id}/bukti/{daftar[0]['id']}"), 200)
    assert berkas.headers["content-type"].startswith("image/png")
    assert berkas.headers["x-content-type-options"] == "nosniff"


@pytest.mark.kasus("KB-35")
def test_indikator_tak_dikenal_404(operator):
    assert operator.kirim_usulan("ISV-404").status_code == 404


@pytest.mark.kasus("KB-35")
def test_indikator_belum_terverifikasi_tetap_diterima(operator):
    # Dikunci: status verifikasi indikator hanya menyaring tampilan publik.
    harus(operator.kirim_usulan("IUP-002"), 200)


@pytest.mark.kasus("KB-36")
def test_dua_usulan_kunci_sama_keputusan_terakhir_menang(dunia, operator, verifikator):
    pertama = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="10"), 200).json()["id"]
    kedua = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="20"), 200).json()["id"]
    harus(verifikator.putuskan(pertama, "DISETUJUI"), 200)
    harus(verifikator.putuskan(kedua, "DISETUJUI"), 200)

    with dunia.sesi() as sesi:
        baris = sesi.scalars(
            select(NilaiIndikator).where(
                NilaiIndikator.id_indikator == "ISV-001",
                NilaiIndikator.wilayah_kode == BULUNGAN,
                NilaiIndikator.tahun == 2024,
                NilaiIndikator.jenis == JenisNilai.REALISASI,
                NilaiIndikator.periode.is_(None),
            )
        ).all()
        log = sesi.scalars(select(LogPerubahan).where(LogPerubahan.referensi_id.in_([str(pertama), str(kedua)]))).all()
    assert len(baris) == 1
    assert baris[0].nilai == 20.0
    assert baris[0].usulan_id == kedua
    assert len(log) == 2


@pytest.mark.kasus("KB-37")
def test_operator_tidak_menjangkau_usulan_operator_lain(operator, operator_lain):
    milik_lain = harus(operator_lain.kirim_usulan("ISV-001"), 200).json()["id"]
    assert milik_lain not in {baris["id"] for baris in operator.daftar_usulan()}
    assert operator.get(f"/api/v1/admin/usulan/{milik_lain}/bukti").status_code == 403
    assert operator.putuskan(milik_lain, "DISETUJUI").status_code == 403


def test_tinjauan_verifikator_membandingkan_kunci_fakta_tepat(dunia, operator, verifikator):
    tahunan = harus(operator.kirim_usulan("ISV-001", tahun=2024), 200).json()["id"]
    jalur = f"/api/v1/admin/usulan/{tahunan}/nilai-saat-ini"
    assert harus(verifikator.get(jalur), 200).json() == {"nilai": 90.0, "nilai_teks": None}
    assert operator.get(jalur).status_code == 403

    with dunia.sesi() as sesi:
        sesi.add_all(
            [
                NilaiIndikator(
                    id_indikator="ISV-002",
                    wilayah_kode=BULUNGAN,
                    tahun=2024,
                    jenis=JenisNilai.REALISASI,
                    periode=1,
                    nilai=0,
                    status_verifikasi="DISETUJUI",
                ),
                NilaiIndikator(
                    id_indikator="ISV-002",
                    wilayah_kode=BULUNGAN,
                    tahun=2024,
                    jenis=JenisNilai.REALISASI,
                    periode=2,
                    nilai_teks="<5",
                    status_verifikasi="DISETUJUI",
                ),
            ]
        )
        sesi.commit()

    periodik = harus(operator.kirim_usulan("ISV-002", tahun=2024, periode="1"), 200).json()["id"]
    jalur_periodik = f"/api/v1/admin/usulan/{periodik}/nilai-saat-ini"
    assert harus(verifikator.get(jalur_periodik), 200).json() == {"nilai": 0, "nilai_teks": None}
    teks = harus(operator.kirim_usulan("ISV-002", tahun=2024, periode="2"), 200).json()["id"]
    assert harus(verifikator.get(f"/api/v1/admin/usulan/{teks}/nilai-saat-ini"), 200).json() == {
        "nilai": None,
        "nilai_teks": "<5",
    }
    assert verifikator.get("/api/v1/admin/usulan/99999/nilai-saat-ini").status_code == 404


@pytest.mark.kasus("KB-38")
def test_admin_mengusulkan_wajib_menyebut_wilayah(admin):
    assert admin.kirim_usulan("ISV-001").status_code == 422
    harus(admin.kirim_usulan("ISV-001", wilayah_kode=PROVINSI), 200)


@pytest.mark.kasus("KB-33")
@pytest.mark.parametrize("nilai", ["nan", "inf", "-inf", "1e309"])
def test_nilai_tak_hingga_ditolak(operator, nilai):
    respons = operator.kirim_usulan(nilai=nilai)
    assert respons.status_code == 422
    assert "hingga" in respons.json()["detail"]


@pytest.mark.kasus("KB-34")
@pytest.mark.parametrize("tahun", ["0", "1999", "2046"])
def test_tahun_di_luar_pagar_kewajaran_ditolak(operator, tahun):
    respons = operator.kirim_usulan(tahun=tahun)
    assert respons.status_code == 422
    assert "Tahun" in respons.json()["detail"]


@pytest.mark.kasus("KB-34")
@pytest.mark.parametrize("tahun", ["2000", "2045"])
def test_tahun_di_tepi_pagar_diterima(operator, tahun):
    harus(operator.kirim_usulan(tahun=tahun), 200)
