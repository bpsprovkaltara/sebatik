"""Usulan operator: periode diperiksa terhadap periodisitas indikatornya.

Benih: ISV-001 tahunan; ISV-002 "Tingkat kemiskinan" SEMESTERAN [3, 9].
"""

from __future__ import annotations

import pytest

BUKTI = {"bukti": ("bukti.pdf", b"%PDF-1.1\n%", "application/pdf")}


def _kirim(client, auth_operator, **ubah):
    data = {"id_indikator": "ISV-002", "tahun": "2024", "jenis": "realisasi", "nilai": "7.1", "sumber": "BRS"}
    return client.post("/api/v1/admin/usulan", headers=auth_operator, data={**data, **ubah}, files=BUKTI)


def test_realisasi_semesteran_dengan_periode_diterima(client, auth_operator):
    assert _kirim(client, auth_operator, periode="2").status_code == 200


@pytest.mark.kasus("KB-32")
def test_realisasi_semesteran_tanpa_periode_ditolak(client, auth_operator):
    response = _kirim(client, auth_operator, periode="")
    assert response.status_code == 422
    assert "Maret atau September" in response.json()["detail"]


@pytest.mark.kasus("KB-32")
def test_target_tidak_boleh_berperiode(client, auth_operator):
    assert _kirim(client, auth_operator, jenis="target", periode="1").status_code == 422


@pytest.mark.kasus("KB-32")
def test_periode_di_luar_rentang_ditolak(client, auth_operator):
    assert _kirim(client, auth_operator, periode="13").status_code == 422
    assert _kirim(client, auth_operator, periode="3").status_code == 422


@pytest.mark.kasus("KB-32")
def test_indikator_tahunan_menolak_periode(client, auth_operator):
    assert _kirim(client, auth_operator, id_indikator="ISV-001", periode="1").status_code == 422


def test_katalog_membawa_pilihan_periode(client):
    katalog = {x["id_indikator"]: x for x in client.get("/api/v1/capaian-explorer").json()["indikator"]}
    assert katalog["ISV-002"]["pilihan_periode"] == [
        {"periode": 1, "label": "Maret"},
        {"periode": 2, "label": "September"},
    ]
    assert katalog["ISV-001"]["pilihan_periode"] == []
    assert katalog["ISV-002"]["periodisitas"] == "SEMESTERAN"


PILIHAN_ISV002 = [{"periode": 1, "label": "Maret"}, {"periode": 2, "label": "September"}]


def test_detail_indikator_explorer_membawa_pilihan_periode(client):
    berkala = client.get("/api/v1/indikator-explorer/ISV-002").json()
    assert berkala["periodisitas"] == "SEMESTERAN"
    assert berkala["pilihan_periode"] == PILIHAN_ISV002

    tahunan = client.get("/api/v1/indikator-explorer/ISV-001").json()
    assert tahunan["pilihan_periode"] == []


def test_detail_capaian_explorer_membawa_pilihan_periode(client):
    berkala = client.get("/api/v1/capaian-explorer/ISV-002").json()
    assert berkala["periodisitas"] == "SEMESTERAN"
    assert berkala["pilihan_periode"] == PILIHAN_ISV002

    tahunan = client.get("/api/v1/capaian-explorer/ISV-001").json()
    assert tahunan["pilihan_periode"] == []
