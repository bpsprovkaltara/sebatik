"""Skenario admin mengunggah Excel master indikator."""

from __future__ import annotations

import pytest

from backend.app.config import settings


@pytest.mark.kasus("KB-23")
def test_unggahan_melebihi_batas_ukuran_413(admin, monkeypatch):
    monkeypatch.setattr(settings, "max_unggah_bytes", 1024)
    assert admin.unggah_admin(b"x" * 2048).status_code == 413
