"""Unit test lapisan transform ETL — fungsi murni, tanpa workbook."""

from __future__ import annotations

import pytest

from src.etl.metadata_pdf import normalize_labels, score_names
from src.etl.transform import (
    bersihkan_teks,
    ekstrak_proxy,
    enum_rpjmd,
    id_indikator,
    kategori_dari_nomor,
    klasifikasi_kerangka,
    nomor_dalam_kategori,
    parse_angka,
)

ISV_MAKS = 10


@pytest.mark.parametrize(
    "masukan,harapan",
    [
        ("227,10", 227.10),
        ("0.251", 0.251),
        ("1.612,75", 1612.75),
        (" 8,90 ", 8.9),
        (" 1 612,75 ", 1612.75),
        ("1,612.75", 1612.75),
        (12, 12.0),
        (3.5, 3.5),
    ],
)
def test_parse_angka_menerima_format_indonesia_dan_internasional(masukan, harapan):
    assert parse_angka(masukan) == harapan


@pytest.mark.parametrize("masukan", ["Tidak Tersedia", "n.a.", "-", "", None, True])
def test_parse_angka_menolak_yang_bukan_angka(masukan):
    """True sengaja ditolak: bool adalah int di Python, tetapi bukan nilai data."""
    assert parse_angka(masukan) is None


def test_bersihkan_teks_meratakan_spasi():
    assert bersihkan_teks("Nama  \n indikator") == "Nama indikator"
    assert bersihkan_teks("   ") is None
    assert bersihkan_teks(None) is None


def test_id_indikator_dibakukan_dua_digit():
    assert id_indikator("iup", 7) == "IUP-07"
    assert id_indikator("ISV", 10) == "ISV-10"
    assert id_indikator("XXX", 1) is None
    assert id_indikator("ISV", None) is None


@pytest.mark.parametrize(
    "masukan,harapan",
    [
        ("Masuk, tetapi belum ada data", "MASUK_TAPI_BELUM_ADA_DATA"),
        ("Dobel ISV dan IUP", "DOBEL_ISV_IUP"),
        ("Tidak masuk RPJMD", "TIDAK_MASUK_RPJMD"),
        ("Masuk RPJMD", "MASUK_RPJMD"),
        ("", "TIDAK_MASUK_RPJMD"),
    ],
)
def test_enum_rpjmd(masukan, harapan):
    assert enum_rpjmd(masukan) == harapan


def test_kategori_diturunkan_dari_penomoran_menyambung():
    """Sheet lama menomori 1..10 sebagai ISV dan sisanya IUP."""
    assert kategori_dari_nomor(1, ISV_MAKS) == "ISV"
    assert kategori_dari_nomor(10, ISV_MAKS) == "ISV"
    assert kategori_dari_nomor(11, ISV_MAKS) == "IUP"
    assert kategori_dari_nomor(None, ISV_MAKS) is None


def test_nomor_iup_digeser_mundur_sebanyak_batas_isv():
    assert nomor_dalam_kategori(11, "IUP", ISV_MAKS) == 1
    assert nomor_dalam_kategori(4, "ISV", ISV_MAKS) == 4
    assert nomor_dalam_kategori(None, "IUP", ISV_MAKS) is None


def test_proxy_dengan_nama_dari_catatan():
    assert ekstrak_proxy("Ya", "Indikator proxy: TPT usia muda") == (1, "TPT usia muda")


def test_proxy_dari_penanda_bernama():
    """Kolom penanda yang berisi nama dipakai sebagai nama proxy."""
    assert ekstrak_proxy("Angka Melek Huruf", None) == (1, "Angka Melek Huruf")


def test_penanda_ya_saja_bukan_nama_proxy():
    assert ekstrak_proxy("Ya", None) == (1, None)


@pytest.mark.parametrize("penanda", ["Tidak", "tidak ada", "-", None])
def test_bukan_proxy(penanda):
    assert ekstrak_proxy(penanda, None) == (0, None)


def test_pdf_label_dan_pencocokan_nama():
    assert "Nama Indikator Rasio Gini" in normalize_labels("Nama Rasio Gini\nIndikator")
    assert (
        score_names(
            "Kontribusi PDRB Provinsi (%)",
            "Kontribusi Produk Domestik Regional Bruto Provinsi (%)",
        )
        >= 85
    )


def _baris(iid, kategori, kelompok, arah, kode, nama):
    return {
        "id_indikator": iid,
        "kategori": kategori,
        "kelompok": kelompok,
        "arah_pembangunan": arah,
        "kode_indikator": kode,
        "nama_indikator": nama,
    }


def test_klasifikasi_isv_dan_iup_memakai_kolom_yang_berbeda():
    """Kolom 'Arah Pembangunan' bermakna beda per kategori; jangan disatukan."""
    hasil = klasifikasi_kerangka(
        [
            _baris(
                "ISV-001",
                "ISV",
                "Sasaran Visi Indonesia Emas 2045",
                "Peningkatan Pendapatan per Kapita",
                "1",
                "PDRB per Kapita",
            ),
            _baris("IUP-001", "IUP", "Transformasi Sosial", "IE1 - Kesehatan untuk Semua", "1", "Usia Harapan Hidup"),
        ]
    )
    isv = hasil["ISV-001"]
    assert isv["sasaran_visi"] == "Peningkatan Pendapatan per Kapita"
    assert isv["arah_pembangunan"] == "Peningkatan Pendapatan per Kapita"
    assert isv["misi_agenda"] is None
    assert isv["arah_ie"] is None
    assert isv["indikator_induk"] is None

    iup = hasil["IUP-001"]
    assert iup["misi_agenda"] == "Transformasi Sosial"
    assert iup["arah_ie"] == "IE1 - Kesehatan untuk Semua"
    assert iup["indikator_induk"] == "Usia Harapan Hidup"
    assert iup["sasaran_visi"] is None
    assert iup["arah_pembangunan"] is None


def test_induk_dipakai_nama_baris_kode_bulat_saat_ada():
    """Grup yang punya baris berkode bulat (mis. '8') memakai nama baris itu."""
    hasil = klasifikasi_kerangka(
        [
            _baris("IUP-014", "IUP", "Transformasi Sosial", "IE2 - ...", "8", "Tingkat kemiskinan"),
            _baris("IUP-200", "IUP", "Transformasi Sosial", "IE2 - ...", "8.a", "Tingkat kemiskinan: Variasi"),
        ]
    )
    assert hasil["IUP-014"]["indikator_induk"] == "Tingkat kemiskinan"
    assert hasil["IUP-200"]["indikator_induk"] == "Tingkat kemiskinan"


def test_induk_bersubkode_dipakai_prefix_terpendek():
    """Tanpa baris berkode bulat, prefix sebelum ':' terpendek jadi nama grup.

    Grup kode 5 memuat AKM (prefix panjang) dan Hasil Pembelajaran; nama grup
    harus yang paling umum, bukan yang paling spesifik.
    """
    hasil = klasifikasi_kerangka(
        [
            _baris(
                "IUP-006",
                "IUP",
                "Transformasi Sosial",
                "IE2 - ...",
                "5.a.1",
                "Persentase kabupaten/kota yang mencapai standar kompetensi minimum pada asesmen tingkat nasional untuk: i) Literasi Membaca",
            ),
            _baris(
                "IUP-010",
                "IUP",
                "Transformasi Sosial",
                "IE2 - ...",
                "5.c",
                "Hasil Pembelajaran: Rata-rata lama sekolah penduduk usia di atas 15 tahun",
            ),
        ]
    )
    assert hasil["IUP-006"]["indikator_induk"] == "Hasil Pembelajaran"
    assert hasil["IUP-010"]["indikator_induk"] == "Hasil Pembelajaran"


def test_induk_baris_berkode_bulat_dengan_titik_dua_dipakai_prefix():
    """Baris berkode bulat yang namanya memuat ':' dipakai bagian depannya."""
    hasil = klasifikasi_kerangka(
        [
            _baris(
                "IUP-004",
                "IUP",
                "Transformasi Sosial",
                "IE1 - ...",
                "3",
                "Insidensi Tuberkulosis (per 100.000 penduduk): Cakupan penemuan kasus Tuberkulosis",
            ),
        ]
    )
    assert hasil["IUP-004"]["indikator_induk"] == "Insidensi Tuberkulosis (per 100.000 penduduk)"


def test_induk_membersihkan_penanda_urutan_dan_sisa_tanda():
    """Penanda 'a. ' di depan dan sisa ' -' di belakang tidak ikut jadi nama."""
    hasil = klasifikasi_kerangka(
        [
            _baris(
                "IUP-045",
                "IUP",
                "Supremasi Hukum",
                "IE10 - ...",
                "28",
                "a. Persentase Penegakan Hukum Peraturan Daerah",
            ),
            _baris(
                "IUP-044",
                "IUP",
                "Transformasi Tata Kelola",
                "IE9 - ...",
                "27.a",
                "Anti Korupsi: Indeks Integritas Nasional -",
            ),
        ]
    )
    assert hasil["IUP-045"]["indikator_induk"] == "Persentase Penegakan Hukum Peraturan Daerah"
    assert hasil["IUP-044"]["indikator_induk"] == "Anti Korupsi"


def test_klasifikasi_melewati_baris_tanpa_id_atau_kategori_asing():
    hasil = klasifikasi_kerangka(
        [
            _baris(None, "ISV", "Kelompok", "Arah", "1", "Nama"),
            _baris("ISV-001", "XXX", "Kelompok", "Arah", "1", "Nama"),
        ]
    )
    assert hasil == {}
