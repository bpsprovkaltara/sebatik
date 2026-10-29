"""Perintah administratif SEBATIK.

Menggantikan seed otomatis yang dulu berjalan saat modul diimpor. Sekarang
pembuatan akun awal adalah tindakan eksplisit yang dijalankan operator saat
pemasangan::

    python -m backend.app.cli seed
    python -m backend.app.cli seed --tampilkan-sandi

Akun uji seragam untuk basis data dev (bukan produksi)::

    python -m backend.app.cli seed-dev
"""

from __future__ import annotations

import argparse
import json
import secrets
import string
import sys
from dataclasses import dataclass, field
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from src.etl.transform.periode import pecah_nilai_berkala

from .akun_uji import AKUN_UJI, TEST_PASSWORD
from .config import Settings, get_settings
from .database import SessionLocal
from .models import JUMLAH_PERIODE, KODE_PROVINSI, Indikator, Pengguna, Peran, Periodisitas, Wilayah
from .repositories import indikator as repo_indikator
from .repositories import nilai as repo_nilai
from .repositories import pengguna as repo_pengguna
from .repositories import wilayah as repo_wilayah
from .security import hash_password

# Panjang sandi acak yang dibuat saat seed. Jauh di atas kebijakan minimum
# karena sandi ini hanya dipakai sekali sebelum wajib diganti.
PANJANG_SANDI_SEED = 20
ABJAD_SANDI = string.ascii_letters + string.digits + "!@#$%^&*-_"

WILAYAH_KALTARA: tuple[tuple[str, str, str, str | None], ...] = (
    ("65", "Kalimantan Utara", "PROVINSI", None),
    ("6501", "Bulungan", "KABUPATEN", "65"),
    ("6502", "Malinau", "KABUPATEN", "65"),
    ("6503", "Nunukan", "KABUPATEN", "65"),
    ("6504", "Tana Tidung", "KABUPATEN", "65"),
    ("6571", "Tarakan", "KOTA", "65"),
)

# Dua slot operator per wilayah, sesuai pemasangan yang berjalan sekarang.
OPERATOR_PER_WILAYAH = 2

# Verifikator hanya boleh di provinsi (lihat `services/pengguna.py`). Dua slot
# supaya satu orang tetap bisa cuti tanpa memblokir antrean keputusan.
VERIFIKATOR_PROVINSI = 2

# Fixture di-generate scripts/ekspor_seed_indikator.py dari Excel klasifikasi
# ISV/IUP, di-commit ke git supaya deploy tidak butuh Excel sama sekali.
BERKAS_SEED_INDIKATOR = Path(__file__).resolve().parent / "data" / "indikator_seed.json"


def seed_indikator(session: Session, berkas: Path = BERKAS_SEED_INDIKATOR) -> int:
    """Isi indikator+metadata+nilai baseline dari fixture bila tabel kosong.

    Idempoten: mengembalikan 0 tanpa melakukan apa pun bila `indikator`
    sudah berisi baris apa pun — supaya redeploy tidak menduplikasi data.
    Tidak melakukan commit, sama seperti `pastikan_wilayah`/`seed_akun`.
    """
    if repo_indikator.jumlah(session) > 0:
        return 0

    muatan = json.loads(berkas.read_text(encoding="utf-8"))
    repo_indikator.seed_massal(
        session,
        indikator=muatan["indikator"],
        metadata=muatan["metadata_indikator"],
        nilai=muatan["nilai_indikator"],
    )
    session.flush()
    return len(muatan["indikator"])


def sandi_acak(panjang: int = PANJANG_SANDI_SEED) -> str:
    """Sandi acak kriptografis; dicetak sekali lalu tidak dapat dilihat lagi."""
    return "".join(secrets.choice(ABJAD_SANDI) for _ in range(panjang))


def pastikan_wilayah(session: Session) -> int:
    """Isi wilayah yang belum ada. Idempoten."""
    dibuat = 0
    for kode, nama, tingkat, induk in WILAYAH_KALTARA:
        if session.get(Wilayah, kode) is None:
            session.add(Wilayah(kode=kode, nama=nama, tingkat=tingkat, parent_kode=induk, aktif=True))
            dibuat += 1
    session.flush()
    return dibuat


def seed_akun(session: Session) -> list[tuple[str, str]]:
    """Buat akun awal yang belum ada; kembalikan (username, sandi) yang baru.

    Akun yang sudah ada tidak disentuh sama sekali — menjalankan ulang perintah
    ini tidak boleh menyetel ulang sandi siapa pun.
    """
    baru: list[tuple[str, str]] = []

    def buat(username: str, nama: str, peran: str, wilayah_kode: str | None) -> None:
        if repo_pengguna.ambil_untuk_login(session, username) is not None:
            return
        sandi = sandi_acak()
        repo_pengguna.buat(
            session,
            username=username,
            nama=nama,
            password_hash=hash_password(sandi),
            peran=peran,
            wilayah_kode=wilayah_kode,
        )
        baru.append((username, sandi))

    buat("admin", "Administrator Awal", Peran.ADMIN, KODE_PROVINSI)
    for nomor in range(1, VERIFIKATOR_PROVINSI + 1):
        buat(
            f"verifikator.{KODE_PROVINSI}.{nomor}",
            f"Verifikator Provinsi {nomor}",
            Peran.VERIFIKATOR,
            KODE_PROVINSI,
        )
    for kode, nama, _tingkat, _induk in WILAYAH_KALTARA:
        for nomor in range(1, OPERATOR_PER_WILAYAH + 1):
            buat(f"operator.{kode}.{nomor}", f"Operator {nama} {nomor}", Peran.OPERATOR, kode)
    session.flush()
    return baru


def alasan_tolak_seed_dev(settings: Settings) -> str | None:
    """Seed dev hanya untuk basis data lokal bernama `sebatik`, `*_dev`, atau `*_test`."""
    if settings.is_production:
        return "SEBATIK_ENVIRONMENT produksi"
    url = make_url(settings.database_url)
    if settings.is_sqlite:
        nama = settings.sqlite_path.stem if settings.sqlite_path else ""
    else:
        if url.host not in (None, "localhost", "127.0.0.1"):
            return f"host basis data bukan lokal ({url.host})"
        nama = url.database or ""
    if nama != "sebatik" and not nama.endswith(("_dev", "_test")):
        return f"nama basis data {nama!r} bukan sebatik, *_dev, atau *_test"
    return None


def seed_akun_uji(session: Session, timpa: bool = False) -> list[str]:
    """Buat atau segarkan akun `AKUN_UJI` dengan TEST_PASSWORD; kembalikan username yang ditulis.

    Akun yang sudah ada dan bukan buatan seed ini (nama tidak berawalan "Uji ")
    hanya ditimpa bila `timpa`, misalnya `admin` dari `cli seed`.
    """
    ditulis: list[str] = []
    for akun in AKUN_UJI:
        pengguna = session.scalars(select(Pengguna).where(Pengguna.username == akun.username)).first()
        if pengguna is None:
            pengguna = Pengguna(username=akun.username)
            session.add(pengguna)
        elif not pengguna.nama.startswith("Uji ") and not timpa:
            continue
        pengguna.nama = akun.nama
        pengguna.password_hash = hash_password(TEST_PASSWORD)
        pengguna.peran = akun.peran
        pengguna.wilayah_kode = akun.wilayah_kode
        pengguna.aktif = akun.aktif
        pengguna.harus_ganti_password = False
        ditulis.append(akun.username)
    session.flush()
    return ditulis


def perintah_seed_dev(timpa: bool) -> int:
    alasan = alasan_tolak_seed_dev(get_settings())
    if alasan:
        print(f"seed-dev ditolak: {alasan}.", file=sys.stderr)
        return 1
    with SessionLocal() as session:
        pastikan_wilayah(session)
        ditulis = seed_akun_uji(session, timpa)
        session.commit()
    lewat = sorted({akun.username for akun in AKUN_UJI} - set(ditulis))
    print(f"Akun uji ditulis ({TEST_PASSWORD}): {', '.join(ditulis) or '-'}")
    if lewat:
        print(f"Dilewati karena sudah ada dan bukan akun uji (pakai --timpa): {', '.join(lewat)}")
    return 0


def perintah_seed(tampilkan_sandi: bool) -> int:
    with SessionLocal() as session:
        wilayah_baru = pastikan_wilayah(session)
        akun_baru = seed_akun(session)
        session.commit()

        print(f"Wilayah ditambahkan: {wilayah_baru}")
        print(f"Akun ditambahkan   : {len(akun_baru)}")
        if not akun_baru:
            print("Tidak ada akun baru; sandi akun yang sudah ada tidak diubah.")
            return 0

        if not tampilkan_sandi:
            print(
                "\nSandi awal TIDAK ditampilkan. Jalankan ulang dengan --tampilkan-sandi\n"
                "pada terminal yang aman untuk melihatnya, atau reset lewat panel admin."
            )
            return 0

        print("\nSandi awal berikut hanya ditampilkan SEKALI. Catat dan bagikan")
        print("lewat kanal aman; semua akun wajib menggantinya saat login pertama.\n")
        lebar = max(len(nama) for nama, _ in akun_baru)
        for username, sandi in akun_baru:
            print(f"  {username.ljust(lebar)}  {sandi}")
        return 0


def perintah_seed_indikator() -> int:
    with SessionLocal() as session:
        jumlah = seed_indikator(session)
        if jumlah == 0:
            print("Tabel indikator sudah terisi; seed dilewati.")
            return 0
        session.commit()
        print(f"Seed indikator selesai: {jumlah} indikator + nilai baseline ditambahkan.")
        return 0


def perbarui_kelompok_makro(session: Session, berkas: Path = BERKAS_SEED_INDIKATOR) -> tuple[int, int]:
    """Isi ulang klasifikasi `kelompok_makro` dari fixture seed.

    Hanya kolom itu yang disentuh — instalasi yang sudah berjalan tidak perlu
    seed ulang. Nilai NULL di fixture tidak menimpa klasifikasi yang sudah
    diisi lewat admin CRUD. Tanpa commit, pemanggil yang memutuskan.
    """
    muatan = json.loads(berkas.read_text(encoding="utf-8"))
    ubah = lewat = 0
    for baris in muatan.get("indikator", []):
        baru = baris.get("kelompok_makro")
        indikator = session.get(Indikator, baris["id_indikator"])
        if indikator is None or baru is None or indikator.kelompok_makro == baru:
            lewat += 1
            continue
        indikator.kelompok_makro = baru
        ubah += 1
    return ubah, lewat


def perintah_perbarui_makro() -> int:
    with SessionLocal() as session:
        ubah, lewat = perbarui_kelompok_makro(session)
        session.commit()
        print(f"Kelompok makro diperbarui: {ubah} diubah, {lewat} dilewati.")
        return 0


# Kolom kerangka pembangunan yang boleh diisi ulang dari fixture seed.
KOLOM_KLASIFIKASI = ("sasaran_visi", "misi_agenda", "arah_ie", "indikator_induk", "kelompok_makro")


def perbarui_klasifikasi(session: Session, berkas: Path = BERKAS_SEED_INDIKATOR) -> tuple[int, int]:
    """Isi ulang klasifikasi kerangka dari fixture seed bila masih kosong.

    Menutup celah instalasi lama yang seeded sebelum kolom `sasaran_visi`,
    `misi_agenda`, dan `indikator_induk` diturunkan dari workbook. Hanya nilai
    yang masih kosong yang diisi — hasil koreksi admin CRUD tidak ditimpa.
    Tanpa commit, pemanggil yang memutuskan.
    """
    muatan = json.loads(berkas.read_text(encoding="utf-8"))
    ubah = lewat = 0
    for baris in muatan.get("indikator", []):
        indikator = session.get(Indikator, baris["id_indikator"])
        if indikator is None:
            lewat += 1
            continue
        for kolom in KOLOM_KLASIFIKASI:
            baru = baris.get(kolom)
            if baru is None or getattr(indikator, kolom) is not None:
                lewat += 1
                continue
            setattr(indikator, kolom, baru)
            ubah += 1
    return ubah, lewat


def perintah_perbarui_klasifikasi() -> int:
    with SessionLocal() as session:
        ubah, lewat = perbarui_klasifikasi(session)
        session.commit()
        print(f"Klasifikasi kerangka diperbarui: {ubah} diubah, {lewat} dilewati.")
        return 0


# Kolom atribut periode yang boleh diisi dari fixture seed bila masih kosong.
KOLOM_ATRIBUT_PERIODE = ("satuan", "periodisitas", "bulan_rilis")


@dataclass
class HasilPerbaruiPeriode:
    atribut_diisi: int = 0
    nilai_dipecah: int = 0
    tidak_cocok: list[str] = field(default_factory=list)


def perbarui_periode_satuan(session: Session, berkas: Path = BERKAS_SEED_INDIKATOR) -> HasilPerbaruiPeriode:
    """Isi satuan/periodisitas yang masih kosong, lalu pecah sel teks multi-rilis.

    Idempoten. Isian admin tidak ditimpa, dan baris hasil verifikasi operator
    (`usulan_id` terisi) tidak pernah disentuh — pagar yang sama dengan unggahan
    massal. Tanpa commit, pemanggil yang memutuskan.
    """
    muatan = json.loads(berkas.read_text(encoding="utf-8"))
    hasil = HasilPerbaruiPeriode()
    for baris in muatan.get("indikator", []):
        indikator = session.get(Indikator, baris["id_indikator"])
        if indikator is None:
            continue
        # `bulan_rilis` hanya berarti bersama `periodisitas`, diisi sekali saat
        # periodisitas pertama kali ditetapkan. Sesudah itu NULL berarti admin
        # sengaja mengosongkannya — dicatat SEBELUM loop mengubah periodisitas.
        periodisitas_lama = indikator.periodisitas
        for kolom in KOLOM_ATRIBUT_PERIODE:
            if kolom == "bulan_rilis" and periodisitas_lama is not None:
                continue
            baru = baris.get(kolom)
            if baru is not None and getattr(indikator, kolom) is None:
                setattr(indikator, kolom, baru)
                hasil.atribut_diisi += 1
    session.flush()

    for indikator in repo_nilai.semua_indikator_ringkas(session):
        jumlah = JUMLAH_PERIODE[Periodisitas(indikator.periodisitas)] if indikator.periodisitas else 0
        if jumlah < 2:
            continue
        for lama in repo_nilai.teks_tahunan_master(session, indikator.id_indikator):
            angka = pecah_nilai_berkala(lama.nilai_teks, jumlah)
            if angka is None:
                hasil.tidak_cocok.append(f"{lama.id_indikator} {lama.wilayah_kode} {lama.tahun}: '{lama.nilai_teks}'")
                continue
            for urutan, nilai in enumerate(angka, start=1):
                ada = repo_nilai.ambil_baris(
                    session,
                    id_indikator=lama.id_indikator,
                    wilayah_kode=lama.wilayah_kode,
                    tahun=lama.tahun,
                    jenis=lama.jenis,
                    periode=urutan,
                )
                if ada is not None and ada.usulan_id is not None:
                    continue
                repo_nilai.upsert(
                    session,
                    id_indikator=lama.id_indikator,
                    wilayah_kode=lama.wilayah_kode,
                    tahun=lama.tahun,
                    jenis=lama.jenis,
                    periode=urutan,
                    nilai=nilai,
                    sumber=lama.sumber,
                    status_verifikasi=lama.status_verifikasi,
                    diverifikasi_pada=lama.diverifikasi_pada,
                )
            repo_nilai.hapus(session, lama)
            hasil.nilai_dipecah += 1
    session.flush()
    return hasil


def perintah_perbarui_periode_satuan() -> int:
    with SessionLocal() as session:
        hasil = perbarui_periode_satuan(session)
        session.commit()
        print(f"Atribut diisi       : {hasil.atribut_diisi}")
        print(f"Nilai teks dipecah  : {hasil.nilai_dipecah}")
        if hasil.tidak_cocok:
            print("Tidak dipecah (jumlah angka tidak cocok dengan periode):")
            for baris in hasil.tidak_cocok:
                print(f"  {baris}")
        return 0


def perintah_periksa() -> int:
    """Ringkasan cepat kesiapan basis data."""
    with SessionLocal() as session:
        wilayah = repo_wilayah.daftar_aktif(session)
        akun = repo_pengguna.daftar_dengan_wilayah(session)
        wajib_ganti = [a for a, _ in akun if a.harus_ganti_password]
        print(f"Wilayah aktif      : {len(wilayah)}")
        print(f"Akun               : {len(akun)}")
        print(f"Wajib ganti sandi  : {len(wajib_ganti)}")
        if wajib_ganti:
            print("  " + ", ".join(a.username for a in wajib_ganti))
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m backend.app.cli", description=__doc__)
    sub = parser.add_subparsers(dest="perintah", required=True)

    seed = sub.add_parser("seed", help="buat wilayah dan akun awal bila belum ada")
    seed.add_argument(
        "--tampilkan-sandi",
        action="store_true",
        help="cetak sandi awal ke layar (hanya di terminal yang aman)",
    )
    seed_dev = sub.add_parser("seed-dev", help="akun uji seragam (Test1234!) di basis data dev; ditolak di produksi")
    seed_dev.add_argument(
        "--timpa",
        action="store_true",
        help="timpa juga akun bernama sama yang bukan akun uji, misalnya admin dari `seed`",
    )
    sub.add_parser("periksa", help="ringkasan kesiapan basis data")
    sub.add_parser(
        "seed-indikator",
        help="isi indikator+metadata+nilai baseline dari fixture bila tabel indikator kosong",
    )
    sub.add_parser(
        "perbarui-kelompok-makro",
        help="isi ulang klasifikasi kelompok_makro indikator dari fixture seed",
    )
    sub.add_parser(
        "perbarui-klasifikasi",
        help="isi ulang klasifikasi kerangka (sasaran_visi, misi_agenda, arah_ie, indikator_induk) yang masih kosong",
    )
    sub.add_parser(
        "perbarui-periode-satuan",
        help="isi satuan/periodisitas yang kosong dan pecah nilai teks multi-rilis per periode",
    )

    argumen = parser.parse_args(argv)
    if argumen.perintah == "seed":
        return perintah_seed(argumen.tampilkan_sandi)
    if argumen.perintah == "seed-dev":
        return perintah_seed_dev(argumen.timpa)
    if argumen.perintah == "seed-indikator":
        return perintah_seed_indikator()
    if argumen.perintah == "perbarui-kelompok-makro":
        return perintah_perbarui_makro()
    if argumen.perintah == "perbarui-klasifikasi":
        return perintah_perbarui_klasifikasi()
    if argumen.perintah == "perbarui-periode-satuan":
        return perintah_perbarui_periode_satuan()
    return perintah_periksa()


if __name__ == "__main__":
    sys.exit(main())
