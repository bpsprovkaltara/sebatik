"""Isi kartu beranda/Insight untuk indikator berkala (benih: ISV-002 SEMESTERAN [3, 9]).

ISV-002 punya realisasi tahunan 2021–2025 dan satu rilis September 2025 (6,5);
ISV-001 tahunan murni (2024 = 103, 2025 = 104).
"""

from __future__ import annotations


def _makro(client):
    return {x["id_indikator"]: x for x in client.get("/api/v1/beranda?tahun=2025").json()["indikator_makro"]}


def test_kartu_memakai_rilis_terbaru_dengan_label_bulan(client):
    kemiskinan = _makro(client)["ISV-002"]
    assert kemiskinan["nilai"] == 6.5
    assert kemiskinan["label_periode"] == "September 2025"


def test_pembanding_periode_sama_yang_belum_ada_tidak_diganti_angka_tahunan(client):
    kemiskinan = _makro(client)["ISV-002"]
    assert kemiskinan["pembanding_label"] == "September 2024"
    assert kemiskinan["perubahan"] is None
    assert kemiskinan["arah_perubahan"] == "TIDAK_ADA_DATA"


def test_indikator_tahunan_dibandingkan_dengan_tahun_lalu(client):
    pdrb = _makro(client)["ISV-001"]
    assert (pdrb["label_periode"], pdrb["pembanding_label"]) == ("2025", "2024")
    assert pdrb["perubahan"] == 1.0


def test_kartu_insight_memakai_label_dan_pembanding_yang_sama(client):
    kartu = {x["id_indikator"]: x for x in client.get("/api/v1/insight").json()["indikator_makro"]}
    assert kartu["ISV-002"]["label_periode"] == "September 2025"
    assert kartu["ISV-002"]["pembanding_label"] == "September 2024"
    assert kartu["ISV-002"]["perubahan"] is None
