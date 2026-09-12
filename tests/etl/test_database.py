"""Kontrak dataset database sebagai satu-satunya masukan loader produksi."""

from __future__ import annotations

import copy

import pytest

from backend.app.models import Indikator, MetadataIndikator, NilaiIndikator
from src.etl.database import DatasetTidakValid, muat_dataset, transformasi_sumber_database, validasi_dataset


def sumber_database() -> dict:
    kepala_master = [
        "ID Indikator",
        "Kategori",
        "Kelompok / Pilar",
        "Arah Pembangunan",
        "Kode Indikator",
        "Nama Indikator (RPJPD Provinsi / dipakai Kaltara)",
        "Indikator Proxy?",
        "Definisi (RPJPD Provinsi)",
        "Rumus Perhitungan (RPJPD Provinsi)",
        "Interpretasi (RPJPD Provinsi)",
        "Sumber Data (RPJPD Provinsi)",
        "Frekuensi (RPJPD Provinsi)",
        "Status Metadata",
        "Perangkat Daerah Pengampu (Kaltara)",
        "Ketersediaan Data",
        "Periode Data",
        "Tahun Data Terakhir",
    ]
    master = [kepala_master]
    for nomor in range(1, 87):
        kategori = "ISV" if nomor <= 6 else "IUP"
        master.append(
            [
                f"{kategori}-{nomor:03d}",
                kategori,
                "Kelompok",
                "Arah",
                str(nomor),
                f"Indikator {nomor}",
                "Tidak",
                "Definisi",
                "Rumus",
                "Interpretasi",
                "BPS",
                "Tahunan",
                "Lengkap",
                "BPS",
                "Tersedia",
                "Tahunan",
                2025,
            ]
        )
    nilai = [
        [
            "ID Indikator",
            "Kategori",
            "Kelompok / Pilar",
            "Kode Indikator",
            "Nama Indikator (Kaltara)",
            "Jenis Nilai",
            "Tahun",
            "Nilai (Angka)",
            "Nilai (Teks Asli)",
            "Satuan/Catatan",
        ]
    ]
    nilai.append(["ISV-001", "ISV", "Kelompok", "1", "Indikator 1", "Realisasi", 2025, 10.5, None, None])
    return {"source": "master.json", "sheets": {"Basis Data Indikator": master, "Data Target-Realisasi": nilai}}


def test_transformasi_menghasilkan_master_tiga_digit_dan_manifest():
    dataset = transformasi_sumber_database(sumber_database())
    assert dataset["manifest"] == {"indikator": 86, "metadata_indikator": 86, "nilai_indikator": 1}
    assert dataset["data"]["indikator"][0]["id_indikator"] == "ISV-001"
    assert dataset["data"]["nilai_indikator"][0]["wilayah_kode"] == "65"


def test_checksum_mendeteksi_perubahan_setelah_transformasi():
    dataset = transformasi_sumber_database(sumber_database())
    rusak = copy.deepcopy(dataset)
    rusak["data"]["nilai_indikator"][0]["nilai"] = 99
    with pytest.raises(DatasetTidakValid, match="Checksum"):
        validasi_dataset(rusak)


def test_loader_mengisi_database_kosong(session):
    dataset = transformasi_sumber_database(sumber_database())
    hasil = muat_dataset(session, dataset)
    session.flush()
    assert hasil == {"indikator": 86, "metadata_indikator": 86, "nilai_indikator": 1, "nilai_dilewati": 0}
    assert session.query(Indikator).count() == 86
    assert session.query(MetadataIndikator).count() == 86
    assert session.query(NilaiIndikator).one().nilai == 10.5


def test_loader_melewati_nilai_yang_dilindungi(session):
    """`lewati_nilai` melindungi baris hasil verifikasi dari ditimpa unggahan."""
    dataset = transformasi_sumber_database(sumber_database())
    hasil = muat_dataset(session, dataset, lewati_nilai={("ISV-001", "65", 2025, "realisasi", None)})
    session.flush()

    assert hasil["nilai_indikator"] == 0
    assert hasil["nilai_dilewati"] == 1
    assert session.query(NilaiIndikator).count() == 0
    # Dimensi tetap dimuat penuh; yang dilindungi hanya tabel fakta.
    assert session.query(Indikator).count() == 86


def test_loader_tanpa_lewati_nilai_berperilaku_seperti_semula(session):
    dataset = transformasi_sumber_database(sumber_database())
    hasil = muat_dataset(session, dataset, lewati_nilai=set())
    session.flush()

    assert hasil["nilai_indikator"] == 1
    assert hasil["nilai_dilewati"] == 0
    assert session.query(NilaiIndikator).one().nilai == 10.5


def test_loader_tidak_menimpa_nilai_lama_yang_dilindungi(session):
    """Baris yang sudah ada dan dilindungi harus tetap memakai angka lamanya."""
    from backend.app.repositories import nilai as repo_nilai

    muat_dataset(session, transformasi_sumber_database(sumber_database()))
    session.flush()
    repo_nilai.upsert(session, id_indikator="ISV-001", wilayah_kode="65", tahun=2025, jenis="realisasi", nilai=99.9)
    session.flush()

    muat_dataset(
        session,
        transformasi_sumber_database(sumber_database()),
        lewati_nilai={("ISV-001", "65", 2025, "realisasi", None)},
    )
    session.flush()

    assert session.query(NilaiIndikator).one().nilai == 99.9


def test_nilai_digabung_lewat_kode_bukan_id_indikator():
    """Kedua sheet berbeda penomoran IUP; kunci gabung wajib (kategori, kode).

    Baris nilai di bawah memakai ID "IUP-011" seperti di berkas nyata, padahal
    indikator berkode "11" di sheet master adalah "IUP-011"... sedangkan baris
    ber-ID "IUP-011" itu sebenarnya milik indikator berkode "1". Tanpa gabung
    lewat kode, nilainya menempel ke indikator yang salah tanpa galat apa pun.
    """
    sumber = sumber_database()
    sumber["sheets"]["Data Target-Realisasi"].append(
        ["IUP-050", "ISV", "Kelompok", "2", "Nama menyesatkan", "Realisasi", 2024, 3.3, None, None]
    )
    dataset = transformasi_sumber_database(sumber)
    cocok = [b for b in dataset["data"]["nilai_indikator"] if b["tahun"] == 2024]

    assert len(cocok) == 1
    # kategori ISV + kode "2" -> ISV-002, bukan IUP-050 dari kolom ID.
    assert cocok[0]["id_indikator"] == "ISV-002"


def test_kode_nilai_yang_tidak_dikenal_menggagalkan_transformasi():
    sumber = sumber_database()
    sumber["sheets"]["Data Target-Realisasi"].append(
        ["ISV-001", "ISV", "Kelompok", "9999", "Tidak dikenal", "Realisasi", 2024, 1.0, None, None]
    )
    with pytest.raises(DatasetTidakValid, match="tidak ada di sheet master"):
        transformasi_sumber_database(sumber)


def test_transformasi_membawa_kelompok_makro():
    sumber = sumber_database()
    sumber["sheets"]["Basis Data Indikator"][0].append("Kelompok Makro")
    for baris in sumber["sheets"]["Basis Data Indikator"][1:]:
        baris.append("Makro - Ekonomi" if baris[0] == "ISV-001" else "Non-Makro")
    dataset = transformasi_sumber_database(sumber)
    isv = next(i for i in dataset["data"]["indikator"] if i["id_indikator"] == "ISV-001")
    assert isv["kelompok_makro"] == "Makro - Ekonomi"


def test_transformasi_tanpa_kolom_makro_tidak_menghasil_kunci():
    # Workbook lama tanpa kolom: kunci tak ada supaya muat_dataset tidak
    # menimpa klasifikasi yang sudah diisi admin dengan NULL.
    dataset = transformasi_sumber_database(sumber_database())
    assert all("kelompok_makro" not in i for i in dataset["data"]["indikator"])


def test_transformasi_menurunkan_klasifikasi_kerangka():
    """Kolom 'Arah Pembangunan' dipisah per kategori; kolom kosong tak ikut.

    Baris IUP tidak boleh membawa `arah_pembangunan` berisi kode IE — kunci
    yang tak ada mencegah unggahan mengosongkan koreksi admin.
    """
    dataset = transformasi_sumber_database(sumber_database())
    indikator = {i["id_indikator"]: i for i in dataset["data"]["indikator"]}

    isv = indikator["ISV-001"]
    assert isv["sasaran_visi"] == "Arah"
    assert isv["arah_pembangunan"] == "Arah"
    assert "misi_agenda" not in isv
    assert "arah_ie" not in isv
    assert "indikator_induk" not in isv

    iup = indikator["IUP-007"]
    assert iup["misi_agenda"] == "Kelompok"
    assert iup["arah_ie"] == "Arah"
    assert iup["indikator_induk"] == "Indikator 7"
    assert "sasaran_visi" not in iup
    assert "arah_pembangunan" not in iup


def test_muat_dataset_mengisi_kelompok_makro(session):
    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="Lama"))
    session.flush()
    sumber = sumber_database()
    sumber["sheets"]["Basis Data Indikator"][0].append("Kelompok Makro")
    for baris in sumber["sheets"]["Basis Data Indikator"][1:]:
        baris.append("Makro - Ekonomi")
    muat_dataset(session, transformasi_sumber_database(sumber))
    assert session.get(Indikator, "ISV-001").kelompok_makro == "Makro - Ekonomi"


def _dengan_teks_tpt(sumber: dict) -> dict:
    """IUP-028 di master uji memakai kode "28"; atributnya SEMESTERAN [2, 8]."""
    sumber["sheets"]["Data Target-Realisasi"].append(
        ["IUP-028", "IUP", "Kelompok", "28", "Indikator 28", "Realisasi", 2025, None, "3.9;3.85", "Nilai tidak tunggal"]
    )
    return sumber


def test_transformasi_membawa_atribut_satuan_dan_periodisitas():
    indikator = {x["id_indikator"]: x for x in transformasi_sumber_database(sumber_database())["data"]["indikator"]}
    assert indikator["ISV-004"]["periodisitas"] == "SEMESTERAN"
    assert indikator["ISV-004"]["bulan_rilis"] == [3, 9]
    assert indikator["ISV-001"]["satuan"] == "Juta Rupiah"
    # ID yang tidak ada di atribut tidak membawa kunci, supaya muat_dataset
    # tidak mengosongkan isian admin.
    assert "periodisitas" not in indikator["IUP-086"]


def test_transformasi_memecah_teks_multi_rilis_menjadi_baris_periode():
    nilai = transformasi_sumber_database(_dengan_teks_tpt(sumber_database()))["data"]["nilai_indikator"]
    tpt = sorted((b["periode"], b["nilai"]) for b in nilai if b["id_indikator"] == "IUP-028")
    assert tpt == [(1, 3.9), (2, 3.85)]


def test_muat_dataset_tidak_menimpa_atribut_isian_admin(session):
    session.add(Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="Lama", satuan="Rp Admin"))
    session.flush()
    muat_dataset(session, transformasi_sumber_database(sumber_database()))
    session.flush()
    assert session.get(Indikator, "ISV-001").satuan == "Rp Admin"
    assert session.get(Indikator, "ISV-004").periodisitas == "SEMESTERAN"


def test_muat_dataset_tidak_mengisi_ulang_bulan_rilis_yang_dikosongkan_admin(session):
    """Admin mengosongkan bulan_rilis (periodisitas sudah ada) -> unggahan ulang tidak mengisi ulang."""
    session.add(
        Indikator(
            id_indikator="ISV-004",
            kategori="ISV",
            nomor=4,
            nama_indikator="Lama",
            periodisitas="SEMESTERAN",
            bulan_rilis=None,
        )
    )
    session.flush()
    muat_dataset(session, transformasi_sumber_database(sumber_database()))
    session.flush()
    assert session.get(Indikator, "ISV-004").bulan_rilis is None


def test_muat_dataset_mengisi_bulan_rilis_saat_periodisitas_masih_kosong(session):
    """Indikator baru atau periodisitas masih NULL tetap menerima bulan_rilis dari YAML."""
    session.add(Indikator(id_indikator="ISV-004", kategori="ISV", nomor=4, nama_indikator="Lama"))
    session.flush()
    muat_dataset(session, transformasi_sumber_database(sumber_database()))
    session.flush()
    indikator = session.get(Indikator, "ISV-004")
    assert indikator.periodisitas == "SEMESTERAN"
    assert indikator.bulan_rilis == [3, 9]


def test_muat_dataset_melindungi_provenansi_baris_tahunan_yang_nilainya_sama(session):
    """Baris tahunan hasil verifikasi tidak boleh kehilangan usulan_id/sumber walau nilainya tidak berubah.

    `unggahan._konflik` hanya melaporkan baris yang nilainya berubah, jadi baris
    yang nilainya sama tidak masuk `lewati_nilai` — pagar di `muat_dataset`
    sendiri wajib melindunginya, bukan hanya baris periodik.
    """
    from backend.app.models import Pengguna, Peran, StatusVerifikasi, UsulanNilai
    from backend.app.repositories import nilai as repo_nilai

    dataset = transformasi_sumber_database(sumber_database())
    muat_dataset(session, dataset)
    session.flush()

    operator = Pengguna(
        username="op.uji2", nama="Operator Uji 2", password_hash="x", peran=Peran.OPERATOR, wilayah_kode="65"
    )
    session.add(operator)
    session.flush()
    usulan = UsulanNilai(
        id_indikator="ISV-001",
        wilayah_kode="65",
        tahun=2025,
        jenis="realisasi",
        periode=None,
        nilai=10.5,
        sumber="BRS",
        pengusul_id=operator.id,
        status=StatusVerifikasi.DISETUJUI,
    )
    session.add(usulan)
    session.flush()
    repo_nilai.upsert(
        session,
        id_indikator="ISV-001",
        wilayah_kode="65",
        tahun=2025,
        jenis="realisasi",
        nilai=10.5,
        sumber="BRS",
        usulan_id=usulan.id,
    )
    session.flush()

    # Unggahan ulang membawa nilai yang SAMA (10.5): `unggahan._konflik` tidak
    # akan menandainya sebagai konflik, jadi kunci ini tidak ada di
    # `lewati_nilai` — pagar di dalam `muat_dataset` sendiri yang diuji di sini.
    hasil = muat_dataset(session, dataset)
    session.flush()

    baris = session.query(NilaiIndikator).filter_by(id_indikator="ISV-001", wilayah_kode="65", tahun=2025).one()
    assert baris.usulan_id == usulan.id
    assert baris.sumber == "BRS"
    assert hasil["nilai_dilewati"] == 1
    assert hasil["nilai_indikator"] == 0


def test_muat_dataset_mengganti_teks_tahunan_dengan_baris_periode(session):
    from backend.app.repositories import nilai as repo_nilai

    muat_dataset(session, transformasi_sumber_database(sumber_database()))
    session.flush()
    repo_nilai.upsert(
        session, id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis="realisasi", nilai_teks="3.9;3.85"
    )
    session.flush()

    muat_dataset(session, transformasi_sumber_database(_dengan_teks_tpt(sumber_database())))
    session.flush()

    tpt = session.query(NilaiIndikator).filter_by(id_indikator="IUP-028").order_by(NilaiIndikator.periode).all()
    assert [(b.periode, b.nilai) for b in tpt] == [(1, 3.9), (2, 3.85)]
