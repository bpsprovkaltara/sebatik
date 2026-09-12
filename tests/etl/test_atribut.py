"""Atribut indikator dari YAML: lengkap, tervalidasi, dan dipakai `indicator_unit`."""

from __future__ import annotations

from collections import Counter

import pytest

from src.etl.config.atribut import AtributTidakValid, atribut_indikator
from src.etl.units import indicator_unit


def test_seluruh_86_indikator_punya_satuan_dan_periodisitas():
    atribut = atribut_indikator()
    assert len(atribut) == 86
    assert all(item.satuan for item in atribut.values())
    assert all(item.periodisitas for item in atribut.values())


def test_keputusan_periodisitas_sesi():
    atribut = atribut_indikator()
    hitung = Counter(item.periodisitas for item in atribut.values())
    assert hitung["SEMESTERAN"] == 5
    assert hitung["BULANAN"] == 1
    assert atribut["IUP-028"].bulan_rilis == (2, 8)
    assert atribut["IUP-028"].jumlah_periode == 2
    assert atribut["ISV-004"].bulan_rilis == (3, 9)
    assert atribut["IUP-050"].bulan_rilis is None
    assert atribut["IUP-013"].periodisitas == "TAHUNAN"
    assert atribut["IUP-013"].bulan_rilis == (8,)


def test_satuan_sejajar_dengan_ekor_nama_indikator():
    atribut = atribut_indikator()
    assert atribut["ISV-001"].satuan == "Juta Rupiah"
    assert atribut["IUP-021"].satuan == "Ribu Orang"
    assert atribut["IUP-050"].satuan == "Persen (%) y-on-y"
    assert atribut["IUP-073"].satuan == "kWh/kapita/tahun"


def test_indicator_unit_membaca_yaml_untuk_id_tiga_dan_dua_digit():
    assert indicator_unit("ISV-001") == "Juta Rupiah"
    # Penomoran rapat ETL lama: IUP-43 adalah IUP ke-43 = IUP-044 di master.
    assert indicator_unit("IUP-43") == indicator_unit("IUP-044") == "Indeks (0–100)"
    assert indicator_unit("IUP-999") is None


def test_bulan_rilis_yang_tidak_cocok_ditolak(tmp_path):
    berkas = tmp_path / "atribut.yaml"
    berkas.write_text('ISV-004:\n  satuan: "Persen (%)"\n  periodisitas: SEMESTERAN\n  bulan_rilis: [3]\n')
    with pytest.raises(AtributTidakValid, match="ISV-004"):
        atribut_indikator.__wrapped__(berkas)


def test_periodisitas_asing_ditolak(tmp_path):
    berkas = tmp_path / "atribut.yaml"
    berkas.write_text("ISV-004:\n  periodisitas: HARIAN\n")
    with pytest.raises(AtributTidakValid, match="HARIAN"):
        atribut_indikator.__wrapped__(berkas)
