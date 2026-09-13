"""Langkah UI yang dipakai berulang oleh skenario E2E."""

from __future__ import annotations

import re
from typing import Any


def masuk_ui(page: Any, username: str, sandi: str) -> None:
    page.goto("/#/masuk")
    form = page.locator('[data-uji="form-masuk"]')
    form.locator('input[name="username"]').fill(username)
    form.locator('input[name="password"]').fill(sandi)
    form.get_by_role("button", name="Masuk").click()


def pilih_opsi(page: Any, label_aria: str, teks: str) -> None:
    """Pilih satu opsi SmartSelect: tombol pemicu ber-aria-label, opsi ber-role option."""
    page.get_by_role("button", name=label_aria).click()
    page.get_by_role("option", name=re.compile(re.escape(teks))).click()


def id_dari(teks: str) -> int:
    """'Usulan #12 dikirim…' / 'batch #7; menunggu…' -> 12 / 7."""
    cocok = re.search(r"#(\d+)", teks)
    assert cocok, f"tidak ada nomor di pesan: {teks!r}"
    return int(cocok.group(1))
