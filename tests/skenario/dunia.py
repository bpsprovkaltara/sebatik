"""Dunia uji skenario: templat basis data sekali per sesi, salinan segar per tes.

Menyalin berkas SQLite jauh lebih murah daripada menjalankan Alembic dan benih
per tes, dan membuat alur panjang (buat akun → usulan → verifikasi) tidak
saling mengotori seperti fixture ber-scope session di tests/api.
"""

from __future__ import annotations

import os
import shutil
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from .aktor import Aktor
from .benih import SANDI, isi_benih

REPO_ROOT = Path(__file__).resolve().parents[2]


def bangun_templat(berkas: Path) -> Path:
    """Skema dari migrasi produksi (bukan create_all), lalu benih skenario."""
    url = f"sqlite:///{berkas.as_posix()}"
    config = Config(str(REPO_ROOT / "backend" / "alembic.ini"))
    config.set_main_option("script_location", str(REPO_ROOT / "backend" / "alembic"))
    config.set_main_option("sqlalchemy.url", url)
    lama = os.environ.get("SEBATIK_DATABASE_URL")
    os.environ["SEBATIK_DATABASE_URL"] = url
    try:
        command.upgrade(config, "head")
    finally:
        if lama is None:
            os.environ.pop("SEBATIK_DATABASE_URL", None)
        else:
            os.environ["SEBATIK_DATABASE_URL"] = lama
    mesin = create_engine(url)
    try:
        with sessionmaker(bind=mesin)() as sesi:
            isi_benih(sesi)
    finally:
        mesin.dispose()
    return berkas


def mesin_untuk(berkas: Path) -> Engine:
    mesin = create_engine(f"sqlite:///{berkas.as_posix()}")

    @event.listens_for(mesin, "connect")
    def _nyalakan_foreign_key(koneksi_dbapi: Any, _catatan: Any) -> None:  # pragma: no cover - hook
        """SQLite mengabaikan foreign key kecuali dinyalakan per koneksi."""
        kursor = koneksi_dbapi.cursor()
        kursor.execute("PRAGMA foreign_keys=ON")
        kursor.close()

    return mesin


def buat_app(mesin: Engine) -> Any:
    from backend.app.deps import get_session
    from backend.app.main import create_app

    pabrik = sessionmaker(bind=mesin, autoflush=False, autocommit=False)

    def sesi_uji() -> Iterator[Session]:
        sesi = pabrik()
        try:
            yield sesi
        finally:
            sesi.close()

    app = create_app()
    app.dependency_overrides[get_session] = sesi_uji
    return app


class Dunia:
    def __init__(self, app: Any, mesin: Engine) -> None:
        self.app = app
        self.mesin = mesin
        self._klien: list[TestClient] = []

    def klien(self) -> TestClient:
        """Satu TestClient per aktor: cookie sesi segar tidak boleh tertukar antar pengguna."""
        klien = TestClient(self.app, raise_server_exceptions=False)
        klien.__enter__()
        self._klien.append(klien)
        return klien

    def aktor(self, username: str, sandi: str = SANDI, *, masuk: bool = True) -> Aktor:
        aktor = Aktor(self.klien(), username, sandi)
        if masuk:
            respons = aktor.masuk()
            assert respons.status_code == 200, f"{username} harus dapat masuk: {respons.text}"
        return aktor

    def sesi(self) -> Session:
        return sessionmaker(bind=self.mesin)()

    def tutup(self) -> None:
        for klien in self._klien:
            klien.__exit__(None, None, None)
        self._klien.clear()


@contextmanager
def dunia_segar(templat: Path, folder: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Dunia]:
    """Salinan DB, arsip dan bukti di `folder`, pembatas login kosong."""
    from backend.app.config import settings
    from backend.app.services.pembatas import pembatas_login

    salinan = folder / "dunia.db"
    shutil.copy(templat, salinan)
    monkeypatch.setattr(settings, "archive_dir", folder / "arsip")
    monkeypatch.setattr(settings, "evidence_dir", folder / "bukti")
    pembatas_login.kosongkan()
    mesin = mesin_untuk(salinan)
    dunia = Dunia(buat_app(mesin), mesin)
    try:
        yield dunia
    finally:
        dunia.tutup()
        pembatas_login.kosongkan()
        mesin.dispose()
