"""Harness E2E lokal: server uji di thread dan Chromium headless terisolasi.

Folder ini hanya dikoleksi bila dipanggil eksplisit (``pytest tests/e2e``),
sehingga ``pytest`` biasa dan job CI ``backend`` tidak membutuhkan Playwright. Koneksi CDP ke
Chrome pengguna hanya lewat ``SEBATIK_E2E_CDP`` yang diisi secara sengaja.
"""

from __future__ import annotations

import os
import shutil
import socket
import tempfile
import threading
import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest
from skenario.dunia import REPO_ROOT, Dunia, bangun_templat, dunia_segar

ALAMAT_CDP = os.environ.get("SEBATIK_E2E_CDP", "").strip()
FOLDER_E2E = Path(__file__).resolve().parent


def pytest_ignore_collect(collection_path: Path, config: pytest.Config) -> bool | None:
    """Abaikan tes E2E kecuali argumen pytest menunjuk folder/berkas di dalamnya."""
    if collection_path.name == "conftest.py" or not collection_path.name.startswith("test_"):
        return None
    dipilih = [Path(arg.split("::")[0]).resolve() for arg in config.invocation_params.args if not arg.startswith("-")]
    if any(jalur == FOLDER_E2E or FOLDER_E2E in jalur.parents for jalur in dipilih):
        return None
    return True


BERKAS_PORT_AKTIF = Path.home() / "Library/Application Support/Google/Chrome/DevToolsActivePort"
FOLDER_GAGAL = REPO_ROOT / "tmp" / "e2e"


def alamat_cdp(nilai: str) -> str:
    """`auto` membaca port + path yang ditulis Chrome saat remote debugging dinyalakan."""
    if nilai != "auto":
        return nilai
    if not BERKAS_PORT_AKTIF.exists():
        pytest.fail("Remote debugging Chrome belum menyala: buka chrome://inspect/#remote-debugging")
    port, jalur = BERKAS_PORT_AKTIF.read_text(encoding="utf-8").splitlines()[:2]
    return f"ws://127.0.0.1:{port}{jalur}"


def _port_bebas() -> int:
    with socket.socket() as soket:
        soket.bind(("127.0.0.1", 0))
        return soket.getsockname()[1]


@dataclass
class Server:
    url: str
    dunia: Dunia


@pytest.hookimpl(tryfirst=True, hookwrapper=True)
def pytest_runtest_makereport(item: Any, call: Any) -> Iterator[None]:
    hasil = yield
    laporan = hasil.get_result()
    setattr(item, f"rep_{laporan.when}", laporan)


@pytest.fixture(scope="session")
def templat_db(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return bangun_templat(tmp_path_factory.mktemp("e2e") / "templat.db")


@contextmanager
def _jalankan_server(dunia: Dunia) -> Iterator[str]:
    """Uvicorn di thread pada port bebas; tidak memakai ulang server yang sudah jalan."""
    import uvicorn

    if not (REPO_ROOT / "frontend" / "dist" / "index.html").exists():
        pytest.fail("frontend/dist belum ada: jalankan `cd frontend && bun run build` dulu")
    port = _port_bebas()
    server_uji = uvicorn.Server(uvicorn.Config(dunia.app, host="127.0.0.1", port=port, log_level="warning"))
    thread = threading.Thread(target=server_uji.run, daemon=True)
    thread.start()
    url = f"http://127.0.0.1:{port}"
    batas = time.monotonic() + 10
    while time.monotonic() < batas:
        try:
            if httpx.get(f"{url}/api/v1/health").status_code == 200:
                break
        except httpx.HTTPError:
            time.sleep(0.1)
    else:
        pytest.fail("server uji tidak siap dalam 10 detik")
    try:
        yield url
    finally:
        server_uji.should_exit = True
        thread.join(timeout=10)


@pytest.fixture
def server(templat_db: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Server]:
    with dunia_segar(templat_db, tmp_path, monkeypatch) as dunia, _jalankan_server(dunia) as url:
        yield Server(url=url, dunia=dunia)


@pytest.fixture(scope="module")
def server_modul(templat_db: Path, tmp_path_factory: pytest.TempPathFactory) -> Iterator[Server]:
    """Satu server untuk seluruh modul: hanya untuk tes yang tidak mengubah data,
    supaya `storageState` (terikat origin, termasuk port) tetap berlaku."""
    with (
        pytest.MonkeyPatch.context() as monkeypatch,
        dunia_segar(templat_db, tmp_path_factory.mktemp("modul"), monkeypatch) as dunia,
        _jalankan_server(dunia) as url,
    ):
        yield Server(url=url, dunia=dunia)


@pytest.fixture(scope="session")
def browser() -> Iterator[Any]:
    sync_api = pytest.importorskip("playwright.sync_api")
    pw = sync_api.sync_playwright().start()
    koneksi = None
    try:
        if not ALAMAT_CDP:
            koneksi = pw.chromium.launch(headless=True)
        else:
            try:
                koneksi = pw.chromium.connect_over_cdp(alamat_cdp(ALAMAT_CDP), timeout=90_000)
            except sync_api.Error as kesalahan:
                pytest.fail(
                    "Koneksi CDP Chrome gagal. Saat tes dimulai, buka jendela Chrome dan "
                    "terima dialog 'Allow remote debugging?' untuk koneksi ini. "
                    f"Detail: {str(kesalahan).splitlines()[0]}",
                    pytrace=False,
                )
        yield koneksi
    finally:
        if not ALAMAT_CDP and koneksi is not None:
            koneksi.close()
        pw.stop()


@contextmanager
def pabrik_halaman(browser: Any, base_url: str, request: pytest.FixtureRequest) -> Iterator[Callable[..., Any]]:
    """Pabrik Page, masing-masing di context sendiri (cookie & localStorage terpisah).

    Trace, tangkapan layar, dan video hanya disimpan ke tmp/e2e/<tes>/ bila tes
    gagal. Argumen `buka(**opsi)` diteruskan ke `browser.new_context`, mis.
    `storage_state`.
    """
    dibuka: list[Any] = []
    folder_video = Path(tempfile.mkdtemp(prefix="sebatik-e2e-video-"))

    def buka(**opsi: Any) -> Any:
        konteks = browser.new_context(base_url=base_url, record_video_dir=str(folder_video), **opsi)
        konteks.tracing.start(screenshots=True, snapshots=True)
        page = konteks.new_page()
        page.set_default_timeout(10_000)
        dibuka.append((konteks, page))
        return page

    try:
        yield buka

        laporan = getattr(request.node, "rep_call", None)
        gagal = laporan is not None and laporan.failed
        for nomor, (konteks, page) in enumerate(dibuka):
            if gagal:
                simpan_jejak(konteks, page, FOLDER_GAGAL / request.node.name, nomor)
            else:
                konteks.tracing.stop()
                konteks.close()
    finally:
        shutil.rmtree(folder_video, ignore_errors=True)


def simpan_jejak(konteks: Any, page: Any, folder: Path, nomor: int = 0) -> None:
    """Simpan tangkapan layar, trace, dan video context lalu tutup context-nya."""
    folder.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(folder / f"layar-{nomor}.png"), full_page=True)
    konteks.tracing.stop(path=str(folder / f"trace-{nomor}.zip"))
    konteks.close()
    if page.video:
        page.video.save_as(str(folder / f"video-{nomor}.webm"))


@pytest.fixture
def halaman_lain(browser: Any, server: Server, request: pytest.FixtureRequest) -> Iterator[Callable[..., Any]]:
    with pabrik_halaman(browser, server.url, request) as buka:
        yield buka


@pytest.fixture
def halaman(halaman_lain: Callable[..., Any]) -> Any:
    return halaman_lain()
