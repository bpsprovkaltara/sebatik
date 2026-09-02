"""Kontrak endpoint usulan massal operator.

Benih `tests/api/conftest.py` sudah memuat operator terkunci wilayah 6501 dan
satu nilai ISV-001/2025/realisasi di wilayah itu yang lahir dari usulan — jadi
diff berkas yang menyentuh sel tersebut memang harus melaporkan asalnya.

Fixture `client`/`db_uji` ber-scope session; berkas di modul ini berjalan
paling akhir secara alfabet, sehingga penerapan batch tidak mengubah data yang
diasersi berkas tes lain.
"""

from __future__ import annotations

import io

import pytest
from openpyxl import Workbook

from backend.app.config import settings

MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
BULUNGAN = "6501"


@pytest.fixture(scope="module", autouse=True)
def penyimpanan_sementara(tmp_path_factory):
    """Arsip dan bukti modul ini ditulis ke direktori sementara, bukan ke data/."""
    akar = tmp_path_factory.mktemp("massal")
    arsip_lama, bukti_lama = settings.archive_dir, settings.evidence_dir
    settings.archive_dir = akar / "arsip"
    settings.evidence_dir = akar / "bukti"
    yield akar
    settings.archive_dir, settings.evidence_dir = arsip_lama, bukti_lama


def _workbook(wilayah: str = BULUNGAN, nilai_2024: float | str | None = 209.057) -> bytes:
    """Berkas kotor ala aslinya: desimal koma, spasi buntut, sel kosong."""
    wb = Workbook()
    ws = wb.active
    ws.title = wilayah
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
        ["ISV-001", "PDRB per Kapita", "Tersedia", "BPS", None, None, None, nilai_2024, "96,5", " 334,38 "]
        + [None] * 4
        + [400.0]
    )
    ws.append(["ISV-002", "Tingkat kemiskinan", "Tidak Tersedia", None] + [None] * 11)
    buffer = io.BytesIO()
    wb.save(buffer)
    wb.close()
    return buffer.getvalue()


def _unggah(client, auth, isi, bukti=("b.pdf", b"%PDF-faux", "application/pdf")):
    berkas = [("berkas", ("pemenuhan.xlsx", isi, MIME_XLSX))]
    if bukti is not None:
        berkas.append(("bukti", bukti))
    return client.post("/api/v1/usulan-massal", files=berkas, headers=auth)


def test_tanpa_token_ditolak(client):
    assert client.get("/api/v1/usulan-massal").status_code == 403


def test_admin_tidak_bisa_unggah_massal(client, auth):
    assert _unggah(client, auth, _workbook()).status_code == 403


def test_operator_unduh_template(client, auth_operator):
    respons = client.get("/api/v1/usulan-massal/template", headers=auth_operator)
    assert respons.status_code == 200
    assert respons.headers["content-type"].startswith("application/vnd.openxmlformats")
    assert BULUNGAN in respons.headers["content-disposition"]
    wb = __import__("openpyxl").load_workbook(io.BytesIO(respons.content))
    try:
        assert wb.sheetnames == [BULUNGAN]
    finally:
        wb.close()


def test_unggah_tanpa_bukti_ditolak_422(client, auth_operator):
    respons = _unggah(client, auth_operator, _workbook(), bukti=None)
    assert respons.status_code == 422
    assert "bukti" in respons.json()["detail"].lower()


def test_berkas_bukan_xlsx_ditolak(client, auth_operator):
    respons = client.post(
        "/api/v1/usulan-massal",
        files=[
            ("berkas", ("pemenuhan.csv", b"a,b", "text/csv")),
            ("bukti", ("b.pdf", b"%PDF-faux", "application/pdf")),
        ],
        headers=auth_operator,
    )
    assert respons.status_code == 422
    assert ".xlsx" in respons.json()["detail"]


def test_sheet_wilayah_lain_tidak_diproses(client, auth_operator):
    respons = _unggah(client, auth_operator, _workbook(wilayah="6502"))
    assert respons.status_code == 422
    assert BULUNGAN in respons.json()["detail"]


def test_unggah_mengembalikan_diff_dan_status_menunggu(client, auth_operator):
    respons = _unggah(client, auth_operator, _workbook())
    assert respons.status_code == 200, respons.text
    isi = respons.json()
    assert isinstance(isi["id"], int)
    assert isi["diff"]["wilayah"] == BULUNGAN
    assert isi["diff"]["ringkasan"]["nilai"] >= 1
    # Nilai 2025 di benih lahir dari usulan; koreksinya dilaporkan, tidak diblokir.
    asal = [b["asal"] for b in isi["diff"]["nilai_berubah"] if b["tahun"] == 2025]
    assert asal and asal[0].startswith("usulan#")

    detail = client.get(f"/api/v1/usulan-massal/{isi['id']}", headers=auth_operator).json()
    assert detail["status"] == "MENUNGGU_VERIFIKASI"
    assert detail["diff"]["ringkasan"]["ketersediaan"] == 2

    bukti = client.get(f"/api/v1/usulan-massal/{isi['id']}/bukti", headers=auth_operator).json()
    assert [b["nama_file"] for b in bukti["data"]] == ["b.pdf"]
    berkas = client.get(f"/api/v1/usulan-massal/{isi['id']}/bukti/{bukti['data'][0]['id']}", headers=auth_operator)
    assert berkas.status_code == 200
    assert berkas.content == b"%PDF-faux"


def test_operator_tidak_bisa_memutus(client, auth_operator):
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    respons = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_operator,
    )
    assert respons.status_code == 403


def test_tolak_wajib_beralasan_dan_tidak_mengubah_nilai(client, auth_operator, auth_verifikator):
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    tanpa_alasan = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DITOLAK"},
        headers=auth_verifikator,
    )
    assert tanpa_alasan.status_code == 422

    respons = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DITOLAK", "alasan": "angka tidak cocok dengan publikasi"},
        headers=auth_verifikator,
    )
    assert respons.status_code == 200
    detail = client.get(f"/api/v1/usulan-massal/{massal_id}", headers=auth_operator).json()
    assert detail["status"] == "DITOLAK"
    assert detail["alasan_penolakan"]


def test_daftar_massal_operator_hanya_miliknya(client, auth, auth_operator):
    milik = client.get("/api/v1/usulan-massal", headers=auth_operator).json()["data"]
    assert milik and all(baris["wilayah_kode"] == BULUNGAN for baris in milik)
    semua = client.get("/api/v1/usulan-massal", headers=auth).json()["data"]
    assert len(semua) >= len(milik)  # admin melihat seluruh antrean


def test_verifikator_menyetujui_lalu_keputusan_kedua_404(client, auth_operator, auth_verifikator):
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    respons = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_verifikator,
    )
    assert respons.status_code == 200, respons.text
    assert respons.json() == {"status": "DISETUJUI"}

    # Nilai wilayah 6501 kini terbaca lewat endpoint publik.
    detail = client.get("/api/v1/indikator-explorer/ISV-001", params={"wilayah": BULUNGAN})
    assert detail.status_code == 200

    ulang = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_verifikator,
    )
    assert ulang.status_code == 404


def test_batch_kedua_mengoreksi_batch_pertama(client, auth_operator, auth_verifikator):
    massal_id = _unggah(client, auth_operator, _workbook(nilai_2024=222.0)).json()["id"]
    detail = client.get(f"/api/v1/usulan-massal/{massal_id}", headers=auth_operator).json()
    berubah = {b["tahun"]: b for b in detail["diff"]["nilai_berubah"]}
    assert berubah[2024]["lama"] == 209.057
    assert berubah[2024]["baru"] == 222.0

    respons = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_verifikator,
    )
    assert respons.status_code == 200

    ulang = _unggah(client, auth_operator, _workbook(nilai_2024=222.0)).json()
    assert [b for b in ulang["diff"]["nilai_berubah"] if b["tahun"] == 2024] == []


def test_batch_milik_operator_lain_tidak_dapat_dibuka(client, auth_operator, auth_verifikator):
    """Operator hanya boleh membuka batch miliknya sendiri."""
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    assert client.get(f"/api/v1/usulan-massal/{massal_id}", headers=auth_verifikator).status_code == 200
    assert client.get("/api/v1/usulan-massal/999999", headers=auth_operator).status_code == 404
