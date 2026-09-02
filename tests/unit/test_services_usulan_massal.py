"""Fungsi murni service usulan massal: diff dan normalisasi."""

from __future__ import annotations

from backend.app.services.usulan_massal import susun_diff_memori


def test_diff_nilai_baru_vs_berubah_vs_asal():
    lama = {("ISV-001", 2024, "realisasi"): 1.0, ("ISV-001", 2025, "realisasi"): 2.0}
    asal = {("ISV-001", 2025, "realisasi"): "usulan#12"}
    baru = {
        ("ISV-001", 2024, "realisasi"): 9.0,
        ("ISV-001", 2025, "realisasi"): 2.0,
        ("ISV-002", 2024, "realisasi"): 5.0,
    }
    diff = susun_diff_memori(lama, baru, asal)
    assert {b["id"] for b in diff["nilai_berubah"]} == {"ISV-001"}
    assert diff["nilai_berubah"][0]["asal"] is None  # ISV-001/2024 bukan berasal usulan
    assert diff["nilai_berubah"][0]["lama"] == 1.0
    assert diff["nilai_berubah"][0]["baru"] == 9.0
    assert {b["id"] for b in diff["nilai_baru"]} == {"ISV-002"}
    assert diff["nilai_baru"][0]["nilai"] == 5.0
    # Nilai 2025 sama sekali tidak muncul: lama == baru.


def test_asal_usulan_dilaporkan_tidak_diblokir():
    lama = {("ISV-001", 2025, "realisasi"): 2.0}
    asal = {("ISV-001", 2025, "realisasi"): "usulan#12"}
    baru = {("ISV-001", 2025, "realisasi"): 7.0}
    diff = susun_diff_memori(lama, baru, asal)
    assert diff["nilai_berubah"][0]["asal"] == "usulan#12"


def test_diff_kosong_bila_sama():
    diff = susun_diff_memori({("ISV-001", 2024, "realisasi"): 1.0}, {("ISV-001", 2024, "realisasi"): 1.0}, {})
    assert diff["nilai_berubah"] == [] and diff["nilai_baru"] == []


def test_nilai_lama_di_luar_berkas_tidak_dilaporkan_hilang():
    """Batch hanya menimpa apa yang ada di berkas; sisanya tidak disentuh."""
    lama = {("ISV-001", 2021, "realisasi"): 1.0, ("ISV-001", 2024, "realisasi"): 2.0}
    diff = susun_diff_memori(lama, {("ISV-001", 2024, "realisasi"): 3.0}, {})
    assert [b["tahun"] for b in diff["nilai_berubah"]] == [2024]
    assert diff["nilai_baru"] == []


def test_folder_bukti_massal_terpisah_dari_usulan_satuan():
    """Kedua antrean menomori dirinya sendiri; tanpa prefiks buktinya bertabrakan."""
    from backend.app.services.bukti import direktori_usulan
    from backend.app.services.usulan_massal import PREFIKS_BUKTI

    assert direktori_usulan(7).name == "7"
    assert direktori_usulan(7, PREFIKS_BUKTI).name == "massal-7"
