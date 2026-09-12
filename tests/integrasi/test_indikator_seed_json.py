"""Tes kewarasan fixture backend/app/data/indikator_seed.json yang di-commit.

Ini bukan tes logic — filenya sudah statis. Tesnya menjaga fixture tidak
diam-diam rusak (duplikat PK, id_indikator salah format, dsb) di commit
berikutnya tanpa lewat scripts/ekspor_seed_indikator.py lagi.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

BERKAS = Path(__file__).resolve().parents[2] / "backend" / "app" / "data" / "indikator_seed.json"
POLA_ID = re.compile(r"^(ISV|IUP)-\d{3}$")


def _muatan() -> dict:
    return json.loads(BERKAS.read_text(encoding="utf-8"))


def test_berkas_ada():
    assert BERKAS.exists(), f"{BERKAS} belum digenerate — jalankan scripts/ekspor_seed_indikator.py"


def test_delapan_puluh_enam_indikator():
    muatan = _muatan()
    assert len(muatan["indikator"]) == 86


def test_setiap_id_indikator_format_tiga_digit():
    for baris in _muatan()["indikator"]:
        assert POLA_ID.match(baris["id_indikator"]), baris["id_indikator"]


def test_tidak_ada_id_indikator_duplikat():
    ids = [baris["id_indikator"] for baris in _muatan()["indikator"]]
    assert len(ids) == len(set(ids))


def test_setiap_indikator_punya_baris_metadata_pasangan():
    muatan = _muatan()
    ids_indikator = {baris["id_indikator"] for baris in muatan["indikator"]}
    ids_metadata = {baris["id_indikator"] for baris in muatan["metadata_indikator"]}
    assert ids_indikator == ids_metadata


def test_nilai_wilayah_selalu_provinsi_dan_jenis_valid():
    for baris in _muatan()["nilai_indikator"]:
        assert baris["wilayah_kode"] == "65"
        assert baris["jenis"] in ("realisasi", "target")


def test_nilai_id_indikator_semuanya_dikenal():
    muatan = _muatan()
    ids_indikator = {baris["id_indikator"] for baris in muatan["indikator"]}
    for baris in muatan["nilai_indikator"]:
        assert baris["id_indikator"] in ids_indikator


def test_tidak_ada_duplikat_kunci_nilai():
    # `periode` ikut kunci alami: rilis semester satu tahun menempati dua baris.
    kunci = [(b["id_indikator"], b["tahun"], b["jenis"], b.get("periode")) for b in _muatan()["nilai_indikator"]]
    assert len(kunci) == len(set(kunci))


def test_seluruh_indikator_punya_satuan_dan_periodisitas():
    for baris in _muatan()["indikator"]:
        assert baris.get("satuan"), baris["id_indikator"]
        assert baris.get("periodisitas"), baris["id_indikator"]


def test_teks_multi_rilis_sudah_dipecah():
    muatan = _muatan()
    berkala = {b["id_indikator"] for b in muatan["indikator"] if b["periodisitas"] != "TAHUNAN"}
    assert not [b for b in muatan["nilai_indikator"] if b["id_indikator"] in berkala and ";" in (b["nilai_teks"] or "")]
    tpt_2025 = sorted(
        (b["periode"], b["nilai"])
        for b in muatan["nilai_indikator"]
        if (b["id_indikator"], b["tahun"], b["jenis"]) == ("IUP-028", 2025, "realisasi")
    )
    assert tpt_2025 == [(1, 3.9), (2, 3.85)]


def test_kelompok_makro_terisi_dan_sesuai_klasifikasi():
    from collections import Counter

    nilai = Counter((baris.get("kelompok_makro") or "") for baris in _muatan()["indikator"])
    makro = {k: v for k, v in nilai.items() if k.startswith("Makro")}
    assert sum(makro.values()) == 21
    assert nilai["Non-Makro"] == 65
    assert makro["Makro - Ekonomi"] == 9
    assert makro["Makro - Sosial & Ketenagakerjaan"] == 6
    assert makro["Makro - Fiskal & Keuangan"] == 4
    assert makro["Makro - Harga"] == 2
