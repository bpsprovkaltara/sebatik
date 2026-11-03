"""Langkah UI yang dipakai berulang oleh skenario E2E."""

from __future__ import annotations

import re
from typing import Any

from axe_playwright_python.sync_playwright import Axe

# TESTING.md §5: tag WCAG 2.0–2.2 A/AA; dampak serious/critical menggagalkan tes.
TAG_AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]
DAMPAK_GAGAL = {"serious", "critical"}


def masuk_ui(page: Any, username: str, sandi: str) -> None:
    page.goto("/#/masuk")
    form = page.locator('[data-uji="form-masuk"]')
    form.locator('input[name="username"]').fill(username)
    form.locator('input[name="password"]').fill(sandi)
    form.get_by_role("button", name="Masuk").click()


def pilih_opsi(page: Any, label_aria: str, teks: str) -> None:
    """Pilih opsi Combobox, baik pemicu Select maupun Popover."""
    page.get_by_label(label_aria).click()
    page.get_by_role("option", name=re.compile(re.escape(teks))).click()


def id_dari(teks: str) -> int:
    """'Usulan #12 dikirim…' / 'batch #7; menunggu…' -> 12 / 7."""
    cocok = re.search(r"#(\d+)", teks)
    assert cocok, f"tidak ada nomor di pesan: {teks!r}"
    return int(cocok.group(1))


def periksa_axe(page: Any, dikecualikan: dict[str, str] | None = None) -> None:
    """Pindai halaman dengan axe; gagal bila ada pelanggaran serious/critical.

    `dikecualikan` memetakan id aturan axe yang dimatikan ke URL issue-nya:
    pelanggaran yang sudah diketahui dimatikan per aturan saja, tidak per halaman.
    """
    aturan = {id_aturan: {"enabled": False} for id_aturan in dikecualikan or {}}
    opsi = {"runOnly": {"type": "tag", "values": TAG_AXE}, "resultTypes": ["violations"], "rules": aturan}
    hasil = Axe().run(page, options=opsi)
    berat = [v for v in hasil.response["violations"] if v.get("impact") in DAMPAK_GAGAL]
    ringkas = [f"{v['id']} ({v['impact']}): {[n['target'] for n in v['nodes']][:3]}" for v in berat]
    assert not berat, f"pelanggaran axe di {page.url}:\n" + "\n".join(ringkas)
