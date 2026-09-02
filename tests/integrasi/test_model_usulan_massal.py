"""Bentuk tabel usulan massal: kolom, tipe, dan relasi terdefinisi benar."""

from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.models import (
    Base,
    BuktiMassal,
    KetersediaanWilayah,
    StatusKetersediaan,
    UsulanMassal,
)


def _sesi():
    mesin = create_engine("sqlite://")
    Base.metadata.create_all(mesin)
    return sessionmaker(bind=mesin)()


def test_status_ketersediaan_nilainya_terbatas():
    assert tuple(StatusKetersediaan) == ("TERSEDIA", "TIDAK_TERSEDIA")


def test_usulan_massal_dibuat_dan_berelasi_bukti():
    with _sesi() as sesi:
        massal = UsulanMassal(
            pengusul_id=1,
            wilayah_kode="6501",
            nama_file_asli="pemenuhan.xlsx",
            path_arsip="/tmp/x.xlsx",
            checksum_sha256="a" * 64,
        )
        sesi.add(massal)
        sesi.flush()
        assert massal.id is not None
        assert massal.status == "MENUNGGU_VERIFIKASI"

        sesi.add(
            BuktiMassal(
                massal_id=massal.id,
                nama_file="b.pdf",
                path_file="/tmp/b.pdf",
                ukuran=3,
                checksum_sha256="b" * 64,
            )
        )
        sesi.commit()
        assert len(sesi.query(BuktiMassal).filter_by(massal_id=massal.id).all()) == 1


def test_ketersediaan_wilayah_pk_komposit():
    with _sesi() as sesi:
        sesi.add(KetersediaanWilayah(id_indikator="ISV-001", wilayah_kode="6501", status="TERSEDIA"))
        sesi.commit()
        baris = sesi.get(KetersediaanWilayah, ("ISV-001", "6501"))
        assert baris.status == "TERSEDIA"
        assert baris.sumber is None
