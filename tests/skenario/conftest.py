"""Fixture dunia skenario; setiap tes mendapat basis data dan penyimpanan berkasnya sendiri."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest

from .aktor import Aktor
from .dunia import Dunia, bangun_templat, dunia_segar


@pytest.fixture(scope="session")
def templat_db(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return bangun_templat(tmp_path_factory.mktemp("skenario") / "templat.db")


@pytest.fixture
def dunia(templat_db: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Dunia]:
    with dunia_segar(templat_db, tmp_path, monkeypatch) as hasil:
        yield hasil


@pytest.fixture
def admin(dunia: Dunia) -> Aktor:
    return dunia.aktor("admin")


@pytest.fixture
def verifikator(dunia: Dunia) -> Aktor:
    return dunia.aktor("verifikator.65")


@pytest.fixture
def operator(dunia: Dunia) -> Aktor:
    return dunia.aktor("operator.6501")


@pytest.fixture
def operator_lain(dunia: Dunia) -> Aktor:
    return dunia.aktor("operator.6502")


@pytest.fixture
def operator_provinsi(dunia: Dunia) -> Aktor:
    return dunia.aktor("operator.65")


@pytest.fixture
def publik(dunia: Dunia) -> Aktor:
    """Pengunjung tanpa login — pembaca angka publik."""
    return dunia.aktor("pengunjung", masuk=False)
