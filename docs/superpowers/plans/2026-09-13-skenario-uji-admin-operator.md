# Mekanisme Uji Skenario Admin & Operator — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Suite skenario API ber-katalog 49 kasus batas untuk peran Admin dan Operator, perbaikan tujuh cacat yang dibuktikannya, dan E2E browser lokal lewat CDP.

**Architecture:** `tests/skenario/` membangun templat SQLite (Alembic + benih) sekali per sesi lalu memberi setiap tes salinannya sendiri; tes ditulis lewat `Aktor` yang hanya berbicara HTTP. Penanda `@pytest.mark.kasus("KB-nn")` diikat ke `docs/pengujian/katalog-kasus-batas.md` oleh satu tes unit. `tests/e2e/` memakai dunia yang sama di belakang uvicorn dan menyetir Chrome pengguna lewat `connect_over_cdp`.

**Tech Stack:** Python 3.11, FastAPI, SQLAlchemy 2.0, Alembic, pytest, httpx/TestClient, openpyxl, React 19 + Vitest, Playwright Python 1.62.0 (CDP saja).

**Spec:** `docs/superpowers/specs/2026-09-13-skenario-uji-admin-operator-design.md`

## Global Constraints

- Repo berada di tier `03-reference/`: **commit hanya bila pemilik sudah mengizinkan commit untuk pekerjaan ini**; tidak pernah push. Setiap langkah "Commit" di bawah bersyarat pada izin itu.
- Jangan sentuh dan jangan ikutkan ke commit: `.github/workflows/ci.yml`, `backend/app/config.py`, `.python-version`, `.DS_Store`, `data/.DS_Store`, spec/plan `run-dev-mac`. Selalu `git add <berkas spesifik>`, tidak pernah `git add -A`/`.`.
- Mac 8 GB: tidak boleh ada engine browser kedua. Jangan pernah menjalankan `playwright install` atau `chromium.launch()`. E2E hanya `connect_over_cdp` ke Chrome yang sudah terbuka.
- Aturan arsitektur (`tests/unit/test_arsitektur.py`): router tanpa `select()`/perulangan/dict > 5 kunci; service tanpa impor FastAPI (penolakan = `services.Penolakan`); SQL hanya di `repositories/`.
- Komentar dan pesan commit berbahasa Indonesia; komentar menjelaskan **mengapa**.
- Backend: `from __future__ import annotations`; ruff `line-length = 120`.
- Kode provinsi: `KODE_PROVINSI` (Python) / konstanta `KODE_PROVINSI = '65'` (JS), bukan literal tersebar.
- Semua perintah dijalankan dari root repo dengan interpreter `.venv-sebatik/bin/python` (disingkat `python` di bawah; aktifkan venv dulu: `source .venv-sebatik/bin/activate`).
- Bila sebuah tes yang direncanakan "lulus tanpa perubahan kode produksi" ternyata merah: **berhenti dan laporkan** ke pemilik — itu cacat di luar katalog, bukan izin untuk memperbaiki diam-diam.

## Peta berkas

| Berkas | Tanggung jawab |
|---|---|
| `tests/skenario/__init__.py` | Menjadikan folder paket (impor `skenario.…` dari `tests/api` dan `tests/e2e`) |
| `tests/skenario/berkas.py` | Pembuat workbook master 86 indikator, workbook Pemenuhan Data, lampiran mini |
| `tests/skenario/benih.py` | Benih dunia skenario + konstanta akun/wilayah/sandi |
| `tests/skenario/dunia.py` | Templat DB, salinan per tes, pembuat app, `Dunia` |
| `tests/skenario/aktor.py` | `Aktor` (klien HTTP satu pengguna) dan `harus()` |
| `tests/skenario/conftest.py` | Fixture `templat_db`, `dunia`, dan aktor per peran |
| `tests/skenario/test_dunia.py` | Bukti isolasi dunia |
| `tests/skenario/test_admin_akun.py` | KB-01, 03–13 (akun & sesi) |
| `tests/skenario/test_admin_indikator.py` | KB-17, 18, 20, 21 |
| `tests/skenario/test_admin_unggahan.py` | KB-23, 25, 26 |
| `tests/skenario/test_operator_usulan.py` | KB-28, 29, 31, 33–38 |
| `tests/skenario/test_operator_massal.py` | KB-02, 41, 43, 46 |
| `tests/skenario/test_alur_lintas_peran.py` | KB-48, 49 |
| `tests/unit/test_katalog_kasus.py` | Katalog ↔ penanda cocok dua arah |
| `docs/pengujian/katalog-kasus-batas.md` | Sumber resmi 49 kasus batas |
| `backend/alembic/versions/0006_penolakan_unggahan.py` | Kolom penolakan unggahan |
| `tests/e2e/{__init__,conftest,langkah,test_e2e_admin,test_e2e_operator}.py` | Harness dan skenario E2E |
| `docs/pengujian/e2e-lokal.md`, `requirements-e2e.txt` | Runbook dan dependensi E2E |

Berkas produksi yang diubah: `backend/app/services/{pengguna,auth,indikator,verifikasi,usulan_massal,unggahan}.py`, `backend/app/repositories/tata_kelola.py`, `backend/app/routers/{admin,usulan,usulan_massal,unggahan}.py`, `backend/app/models/tata_kelola.py`, `backend/app/schemas/unggahan.py`, `src/etl/transform/pemenuhan.py`, `frontend/src/api/endpoints.js`, `frontend/src/components/admin/{UnggahExcelPanel,ImportMassal,SubmissionTable}.jsx`, `frontend/src/pages/AdminPage.jsx`, `pyproject.toml`, `AGENTS.md`, `docs/refactoring/testing-ci.md`.

---

### Task 1: Baseline dan spike CDP

Tidak ada kode yang disimpan. Tujuannya: (a) tahu kondisi awal suite, (b) membuktikan Playwright bisa menempel ke Chrome 152 pengguna tanpa engine kedua.

**Files:**
- Create (sekali pakai, di luar repo): `$SCRATCH/spike_cdp.py` — `$SCRATCH` = direktori scratchpad sesi, bukan repo.

- [ ] **Step 1: Catat baseline backend**

Run:
```bash
source .venv-sebatik/bin/activate
python -m pytest -q 2>&1 | tail -5
ruff check . ; ruff format --check . ; mypy backend src
```
Expected: catat jumlah lulus/gagal/lewat. Bila ada yang merah **sebelum** pekerjaan dimulai, laporkan ke pemilik dan jangan lanjut.

- [ ] **Step 2: Catat baseline frontend**

Run: `cd frontend && pnpm lint && pnpm test && cd ..`
Expected: hijau; catat jumlah tes Vitest.

- [ ] **Step 3: Pasang Playwright tanpa browser**

Run: `python -m pip install playwright==1.62.0`
Expected: terpasang. **Jangan** jalankan `playwright install`.

- [ ] **Step 4: Minta pemilik menyalakan remote debugging**

Minta pemilik membuka `chrome://inspect/#remote-debugging` di Chrome yang sedang dipakai dan menyalakan sakelarnya. Lalu periksa:
```bash
cat "$HOME/Library/Application Support/Google/Chrome/DevToolsActivePort"
```
Expected: dua baris — port dan path `/devtools/browser/<uuid>`.

- [ ] **Step 5: Tulis skrip spike**

`$SCRATCH/spike_cdp.py`:
```python
"""Spike sekali pakai: bisakah Playwright menempel ke Chrome pengguna lewat CDP?"""
from pathlib import Path

from playwright.sync_api import sync_playwright

berkas = Path.home() / "Library/Application Support/Google/Chrome/DevToolsActivePort"
port, jalur = berkas.read_text().splitlines()[:2]
alamat = f"ws://127.0.0.1:{port}{jalur}"
print("menempel ke", alamat)

pw = sync_playwright().start()
try:
    browser = pw.chromium.connect_over_cdp(alamat)
    konteks = browser.new_context()
    halaman = konteks.new_page()
    halaman.set_content("<h1 id='x'>halo sebatik</h1>")
    print("isi:", halaman.locator("#x").inner_text())
    konteks.close()
finally:
    pw.stop()  # memutus koneksi saja; browser.close() sengaja tidak dipanggil
print("selesai")
```

- [ ] **Step 6: Jalankan spike**

Run: `python "$SCRATCH/spike_cdp.py"` (setujui dialog izin di Chrome bila muncul)
Expected: mencetak `isi: halo sebatik` lalu `selesai`, satu jendela sementara muncul lalu tertutup, dan **Chrome pengguna tetap hidup** beserta tab-tabnya.

Bila `connect_over_cdp` gagal dengan alamat ws, coba sekali lagi dengan `http://127.0.0.1:{port}`. Bila keduanya gagal: **berhenti**, laporkan pesan galatnya ke pemilik, dan kerjakan Task 2–15 saja (E2E Task 16–17 ditunda). Jangan pernah beralih ke `chromium.launch()`.

- [ ] **Step 7: Catat hasil spike**

Catat bentuk alamat yang berhasil (ws atau http). Task 16 memakai bentuk itu di `alamat_cdp()`. Hapus skrip spike. Minta pemilik mematikan sakelar remote debugging.

### Task 2: Fondasi dunia skenario

**Files:**
- Create: `tests/skenario/__init__.py`, `tests/skenario/berkas.py`, `tests/skenario/benih.py`, `tests/skenario/aktor.py`, `tests/skenario/dunia.py`, `tests/skenario/conftest.py`, `tests/skenario/test_dunia.py`
- Modify: `pyproject.toml` (bagian `[tool.pytest.ini_options]`), `tests/api/test_unggahan.py:16-95`, `tests/api/test_usulan_massal.py:12-70`

**Interfaces:**
- Produces:
  - `skenario.berkas`: `MIME_XLSX: str`, `PDF_MINI: bytes`, `PNG_MINI: bytes`, `id_uji(nomor: int) -> str`, `workbook_master(jumlah: int = 86, nilai: list[list] | None = None) -> bytes`, `workbook_pemenuhan(wilayah: str = "6501", nilai_2024: float | str | None = 209.057) -> bytes`, `bukti_pdf(nama: str = "bukti.pdf") -> tuple[str, bytes, str]`
  - `skenario.benih`: `PROVINSI, BULUNGAN, MALINAU, NUNUKAN`, `SANDI, SANDI_AWAL, SANDI_RESET`, `NILAI_BULUNGAN_2024 = 90.0`, `AKUN`, `isi_benih(sesi) -> None`
  - `skenario.aktor`: `harus(respons, kode) -> Response`, `class Aktor(klien, username, sandi)` dengan metode di Step 5
  - `skenario.dunia`: `bangun_templat(berkas: Path) -> Path`, `mesin_untuk(berkas: Path) -> Engine`, `buat_app(mesin: Engine)`, `class Dunia` (`klien()`, `aktor(username, sandi=SANDI, *, masuk=True)`, `sesi()`, `tutup()`), `dunia_segar(templat, folder, monkeypatch)` (context manager)
  - Fixture: `templat_db`, `dunia`, `admin`, `verifikator`, `operator` (6501), `operator_lain` (6502), `operator_provinsi` (65), `publik` (tanpa login)

- [ ] **Step 1: Daftarkan penanda pytest**

Di `pyproject.toml`, tambahkan di bawah `pythonpath = ["."]` pada `[tool.pytest.ini_options]`:
```toml
markers = [
    "kasus(id): tes ini membuktikan kasus batas di docs/pengujian/katalog-kasus-batas.md",
    "e2e: uji browser lokal lewat CDP; dilewati bila SEBATIK_E2E_CDP kosong",
]
```

- [ ] **Step 2: Buat paket dan pembuat berkas**

`tests/skenario/__init__.py`:
```python
"""Suite skenario operasional Admin dan Operator (lihat docs/pengujian/katalog-kasus-batas.md)."""
```

`tests/skenario/berkas.py`:
```python
"""Pembuat berkas uji yang dipakai bersama tests/api, tests/skenario, dan tests/e2e.

Bentuk workbook uji hanya didefinisikan di sini supaya perubahan tata letak
`workbook.yaml` cukup diikuti di satu tempat.
"""

from __future__ import annotations

import io

from openpyxl import Workbook

MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
PDF_MINI = b"%PDF-1.1\n%"
PNG_MINI = b"\x89PNG\r\n\x1a\n"

HEADER_MASTER = [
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
HEADER_NILAI = [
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


def id_uji(nomor: int) -> str:
    """10 ISV lalu 76 IUP — `validasi_dataset` mewajibkan tepat 86 ID."""
    return f"ISV-{nomor:03d}" if nomor <= 10 else f"IUP-{nomor - 10:03d}"


def workbook_master(jumlah: int = 86, nilai: list[list] | None = None) -> bytes:
    """Workbook master sintetis; `nilai` = baris sheet 'Data Target-Realisasi' (lihat HEADER_NILAI)."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Basis Data Indikator"
    ws.append(HEADER_MASTER)
    for nomor in range(1, jumlah + 1):
        iid = id_uji(nomor)
        ws.append(
            [
                iid,
                iid.split("-")[0],
                "Kelompok",
                "Arah",
                str(nomor),
                f"Indikator {iid}",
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
    ws2 = wb.create_sheet("Data Target-Realisasi")
    ws2.append(HEADER_NILAI)
    for baris in nilai or []:
        ws2.append(baris)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def workbook_pemenuhan(wilayah: str = "6501", nilai_2024: float | str | None = 209.057) -> bytes:
    """Berkas Pemenuhan Data kotor ala aslinya: desimal koma, spasi buntut, sel kosong.

    ISV-001 membawa realisasi 2024 (`nilai_2024`) dan 2025, target 2025 dan 2045;
    ISV-002 hanya menyatakan ketersediaan.
    """
    wb = Workbook()
    ws = wb.active
    ws.title = wilayah
    ws.append(
        ["ID Indikator", "Nama Indikator", "Ketersediaan Data", "Sumber Data", "Realisasi"]
        + [None] * 4
        + ["Target"]
        + [None] * 5
    )
    ws.append([None, None, None, None, 2021, 2022, 2023, 2024, 2025, 2025, 2026, 2027, 2028, 2029, "Target 2045"])
    ws.append(
        ["ISV-001", "PDRB per Kapita", "Tersedia", "BPS", None, None, None, nilai_2024, "96,5", " 334,38 "]
        + [None] * 4
        + [400.0]
    )
    ws.append(["ISV-002", "Tingkat kemiskinan", "Tidak Tersedia", None] + [None] * 11)
    buffer = io.BytesIO()
    wb.save(buffer)
    wb.close()
    return buffer.getvalue()


def bukti_pdf(nama: str = "bukti.pdf") -> tuple[str, bytes, str]:
    return (nama, PDF_MINI, "application/pdf")
```

- [ ] **Step 3: Pakai pembuat berkas di tes lama**

Di `tests/api/test_unggahan.py`: hapus definisi `HEADER_MASTER`, `HEADER_NILAI`, `_id_uji`, dan `_workbook` (baris 23–95), lalu tambahkan setelah blok impor:
```python
from skenario.berkas import id_uji as _id_uji
from skenario.berkas import workbook_master as _workbook
```
Jalankan `grep -nE 'HEADER_|Workbook|io\.' tests/api/test_unggahan.py`. Bila `HEADER_MASTER`/`HEADER_NILAI` masih dipakai, impor juga dari `skenario.berkas`; hapus `from openpyxl import Workbook` dan `import io` bila tidak lagi dipakai.

Di `tests/api/test_usulan_massal.py`: hapus definisi `_workbook` (baris 36–70) dan tambahkan:
```python
from skenario.berkas import workbook_pemenuhan as _workbook
```
Hapus `from openpyxl import Workbook` bila tidak lagi dipakai (`io` tetap dipakai `test_operator_unduh_template`).

Impor `skenario.…` berhasil karena `tests/` tidak ber-`__init__.py`: pytest (mode `prepend`) menaruh `tests/` di `sys.path` untuk paket `tests/api`.

- [ ] **Step 4: Tulis benih**

`tests/skenario/benih.py`:
```python
"""Benih dunia skenario.

Sekecil mungkin, tetapi setiap kasus di katalog punya bahannya: indikator
tahunan dan semesteran, satu indikator belum terverifikasi, satu indikator
tanpa nilai untuk diuji hapus, satu wilayah nonaktif, dan akun untuk setiap
peran — termasuk operator provinsi yang memang dibuat `cli seed`.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from backend.app.models import (
    Indikator,
    JenisNilai,
    MetadataIndikator,
    NilaiIndikator,
    Pengguna,
    Peran,
    StatusVerifikasi,
    Wilayah,
)
from backend.app.security import hash_password

PROVINSI = "65"
BULUNGAN = "6501"
MALINAU = "6502"
# Dinonaktifkan di benih: bahan KB-05 (penempatan di wilayah nonaktif).
NUNUKAN = "6503"

SANDI = "Sebatik-Uji-Skenario-2026!"
SANDI_AWAL = "Sandi-Awal-Operator-2026!"
SANDI_RESET = "Sandi-Reset-Admin-2026!"

AKUN: dict[str, tuple[str, str]] = {
    "admin": (Peran.ADMIN, PROVINSI),
    "admin.dua": (Peran.ADMIN, PROVINSI),
    "verifikator.65": (Peran.VERIFIKATOR, PROVINSI),
    "operator.6501": (Peran.OPERATOR, BULUNGAN),
    "operator.6502": (Peran.OPERATOR, MALINAU),
    "operator.65": (Peran.OPERATOR, PROVINSI),
}

# Nilai wilayah dari master (tanpa usulan_id): pembanding KB-36, KB-46, KB-49.
NILAI_BULUNGAN_2024 = 90.0


def _indikator(id_indikator: str, nama: str, sekarang: datetime, **ubah: Any) -> Indikator:
    kategori, nomor = id_indikator.split("-")
    baku: dict[str, Any] = {
        "kategori": kategori,
        "nomor": int(nomor),
        "kode_indikator": nomor.lstrip("0") or "0",
        "nama_indikator": nama,
        "kelompok": "Transformasi Ekonomi",
        "arah_pembangunan": "Peningkatan produktivitas",
        "sasaran_visi": "1",
        "misi_agenda": "2",
        "arah_ie": "IE3",
        "indikator_induk": "4",
        "satuan": "Persen (%)",
        "opd_pengampu": "BPS",
        "tim_pjk": "Neraca",
        "status_metadata": "LENGKAP",
        "tahun_terakhir": 2025,
        "is_proxy": False,
        "arah_baik": "NAIK",
        "arah_baik_terverifikasi": True,
        "status_verifikasi": StatusVerifikasi.DISETUJUI,
        "diverifikasi_pada": sekarang,
    }
    return Indikator(id_indikator=id_indikator, **{**baku, **ubah})


def isi_benih(sesi: Session) -> None:
    sekarang = datetime.now(UTC)

    # Wilayah sudah ditanam migrasi 0002; benih hanya menonaktifkan satu.
    nonaktif = sesi.get(Wilayah, NUNUKAN)
    assert nonaktif is not None, "migrasi 0002 harus sudah menanam wilayah"
    nonaktif.aktif = False

    sesi.add_all(
        [
            _indikator("ISV-001", "PDRB per Kapita", sekarang, kelompok_makro="Makro Ekonomi"),
            _indikator(
                "ISV-002",
                "Tingkat kemiskinan",
                sekarang,
                arah_baik="TURUN",
                periodisitas="SEMESTERAN",
                bulan_rilis=[3, 9],
            ),
            _indikator("ISV-003", "Indikator Uji Hapus", sekarang),
            _indikator(
                "IUP-001",
                "Usia Harapan Hidup",
                sekarang,
                kelompok="Transformasi Sosial",
                arah_baik=None,
                arah_baik_terverifikasi=False,
            ),
            _indikator(
                "IUP-002",
                "Indikator Belum Diverifikasi",
                sekarang,
                status_verifikasi=StatusVerifikasi.MENUNGGU,
            ),
        ]
    )
    sesi.flush()

    for id_indikator in ("ISV-001", "ISV-002"):
        sesi.add(
            MetadataIndikator(
                id_indikator=id_indikator,
                definisi=f"Definisi {id_indikator}.",
                rumus_mentah="a / b × 100",
                interpretasi="Makin tinggi makin baik.",
                sumber_data="Susenas",
                frekuensi="Tahunan",
                status_metadata="LENGKAP",
                sumber_metadata="RPJPD Provinsi",
                perlu_verifikasi_manual=False,
            )
        )

    def nilai(id_indikator: str, wilayah: str, tahun: int, jenis: str, angka: float) -> NilaiIndikator:
        return NilaiIndikator(
            id_indikator=id_indikator,
            wilayah_kode=wilayah,
            tahun=tahun,
            jenis=jenis,
            nilai=angka,
            sumber="benih skenario",
            status_verifikasi=StatusVerifikasi.DISETUJUI,
            diverifikasi_pada=sekarang,
        )

    sesi.add_all(
        [
            nilai("ISV-001", PROVINSI, 2023, JenisNilai.REALISASI, 100.0),
            nilai("ISV-001", PROVINSI, 2024, JenisNilai.REALISASI, 101.0),
            nilai("ISV-001", PROVINSI, 2029, JenisNilai.TARGET, 150.0),
            nilai("ISV-001", PROVINSI, 2045, JenisNilai.TARGET, 200.0),
            nilai("ISV-001", BULUNGAN, 2024, JenisNilai.REALISASI, NILAI_BULUNGAN_2024),
        ]
    )

    for username, (peran, wilayah) in AKUN.items():
        sesi.add(
            Pengguna(
                username=username,
                nama=username,
                password_hash=hash_password(SANDI),
                peran=peran,
                wilayah_kode=wilayah,
                harus_ganti_password=False,
            )
        )
    sesi.commit()
```

- [ ] **Step 5: Tulis Aktor**

`tests/skenario/aktor.py`:
```python
"""Aktor: satu pengguna yang bekerja lewat HTTP, persis seperti klien sungguhan.

Aktor tidak pernah menulis basis data. Tes boleh MEMBACA basis data untuk
menegaskan hasil, tetapi setiap perubahan keadaan lewat API — supaya yang
teruji adalah perilaku yang dilihat pengguna, bukan jalan pintas repository.
"""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient
from httpx import Response

from .benih import SANDI_AWAL
from .berkas import MIME_XLSX, bukti_pdf

Lampiran = tuple[str, bytes, str]


def harus(respons: Response, kode: int) -> Response:
    """Tegaskan kode status dengan pesan yang langsung menunjukkan isi galat."""
    assert respons.status_code == kode, (
        f"{respons.request.method} {respons.request.url} -> {respons.status_code}: {respons.text}"
    )
    return respons


class Aktor:
    def __init__(self, klien: TestClient, username: str, sandi: str) -> None:
        self.klien = klien
        self.username = username
        self.sandi = sandi
        self.header: dict[str, str] = {}

    # --- sesi ---------------------------------------------------------------
    def masuk(self, sandi: str | None = None) -> Response:
        respons = self.klien.post(
            "/api/v1/auth/login", data={"username": self.username, "password": sandi or self.sandi}
        )
        if respons.status_code == 200:
            self.header = {"Authorization": f"Bearer {respons.json()['access_token']}"}
        return respons

    def segarkan(self) -> Response:
        return self.klien.post("/api/v1/auth/refresh")

    def ganti_sandi(self, lama: str, baru: str) -> Response:
        respons = self.klien.post(
            "/api/v1/auth/ganti-password",
            headers=self.header,
            data={"password_lama": lama, "password_baru": baru},
        )
        if respons.status_code == 200:
            self.sandi = baru
        return respons

    def get(self, jalur: str, **opsi: Any) -> Response:
        return self.klien.get(jalur, headers=self.header, **opsi)

    def _post(self, jalur: str, **opsi: Any) -> Response:
        return self.klien.post(jalur, headers=self.header, **opsi)

    # --- akun (admin) -------------------------------------------------------
    def buat_akun(
        self, username: str, peran: str, wilayah_kode: str | None = None, *, sandi: str = SANDI_AWAL
    ) -> Response:
        data = {"username": username, "nama": username, "password": sandi, "peran": peran}
        if wilayah_kode is not None:
            data["wilayah_kode"] = wilayah_kode
        return self._post("/api/v1/admin/pengguna", data=data)

    def id_akun(self, username: str) -> int:
        daftar = harus(self.get("/api/v1/admin/pengguna"), 200).json()["data"]
        return next(akun["id"] for akun in daftar if akun["username"] == username)

    def ubah_status(self, pengguna_id: int, aktif: bool) -> Response:
        return self.klien.patch(
            f"/api/v1/admin/pengguna/{pengguna_id}/status", headers=self.header, data={"aktif": str(aktif).lower()}
        )

    def reset_sandi(self, pengguna_id: int, baru: str) -> Response:
        return self._post(f"/api/v1/admin/pengguna/{pengguna_id}/reset-password", data={"password_baru": baru})

    # --- indikator (admin) --------------------------------------------------
    def buat_indikator(self, id_indikator: str, **field: Any) -> Response:
        kategori, nomor = id_indikator.split("-")
        data = {"id_indikator": id_indikator, "kategori": kategori, "nomor": int(nomor)}
        data.setdefault("nama_indikator", f"Indikator {id_indikator}")
        return self._post("/api/v1/admin/indikator", data={**data, **field})

    def perbarui_indikator(self, id_indikator: str, nama_indikator: str, **field: Any) -> Response:
        kategori, nomor = id_indikator.split("-")
        data = {"kategori": kategori, "nomor": int(nomor), "nama_indikator": nama_indikator, **field}
        return self.klien.put(f"/api/v1/admin/indikator/{id_indikator}", headers=self.header, data=data)

    def hapus_indikator(self, id_indikator: str, *, konfirmasi: bool = True) -> Response:
        return self.klien.delete(
            f"/api/v1/admin/indikator/{id_indikator}",
            headers=self.header,
            params={"konfirmasi": str(konfirmasi).lower()},
        )

    def koreksi_arah_baik(self, id_indikator: str, arah: str) -> Response:
        return self.klien.put(f"/api/v1/arah-baik/{id_indikator}", headers=self.header, data={"arah_baik": arah})

    # --- usulan tunggal -----------------------------------------------------
    def kirim_usulan(
        self,
        id_indikator: str = "ISV-001",
        *,
        tahun: int | str = 2024,
        jenis: str = "realisasi",
        nilai: str = "12.5",
        periode: str = "",
        sumber: str = "BRS",
        wilayah_kode: str | None = None,
        bukti: list[Lampiran] | None = None,
    ) -> Response:
        """`nilai` sengaja string: kasus batas mengirim 'nan', 'inf', '1e309'."""
        data = {
            "id_indikator": id_indikator,
            "tahun": str(tahun),
            "jenis": jenis,
            "nilai": nilai,
            "periode": periode,
            "sumber": sumber,
        }
        if wilayah_kode is not None:
            data["wilayah_kode"] = wilayah_kode
        lampiran = [bukti_pdf()] if bukti is None else bukti
        berkas = [("bukti", item) for item in lampiran]
        return self._post("/api/v1/admin/usulan", data=data, files=berkas or None)

    def putuskan(self, usulan_id: int, keputusan: str, alasan: str | None = None) -> Response:
        data = {"keputusan": keputusan}
        if alasan:
            data["alasan"] = alasan
        return self._post(f"/api/v1/admin/usulan/{usulan_id}/verifikasi", data=data)

    def daftar_usulan(self) -> list[dict[str, Any]]:
        return harus(self.get("/api/v1/admin/usulan"), 200).json()["data"]

    # --- usulan massal ------------------------------------------------------
    def unduh_template(self) -> Response:
        return self.get("/api/v1/usulan-massal/template")

    def unggah_massal(
        self, isi: bytes, *, bukti: list[Lampiran] | None = None, nama: str = "pemenuhan.xlsx"
    ) -> Response:
        lampiran = [bukti_pdf()] if bukti is None else bukti
        berkas = [("berkas", (nama, isi, MIME_XLSX))] + [("bukti", item) for item in lampiran]
        return self._post("/api/v1/usulan-massal", files=berkas)

    def putuskan_massal(self, massal_id: int, keputusan: str, alasan: str | None = None) -> Response:
        data = {"keputusan": keputusan}
        if alasan:
            data["alasan"] = alasan
        return self._post(f"/api/v1/usulan-massal/{massal_id}/verifikasi", data=data)

    # --- unggahan Excel admin -----------------------------------------------
    def unggah_admin(self, isi: bytes, nama: str = "master.xlsx") -> Response:
        return self._post("/api/v1/admin/unggah/pratinjau", files={"file": (nama, isi, MIME_XLSX)})

    def setujui_unggahan(self, unggahan_id: int) -> Response:
        return self._post(f"/api/v1/admin/unggah/{unggahan_id}/setujui")
```

- [ ] **Step 6: Tulis dunia**

`tests/skenario/dunia.py`:
```python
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
```

- [ ] **Step 7: Tulis conftest**

`tests/skenario/conftest.py`:
```python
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
```

- [ ] **Step 8: Tulis bukti isolasi**

`tests/skenario/test_dunia.py`:
```python
"""Dunia skenario benar-benar terisolasi per tes dan setiap peran dapat masuk."""

from __future__ import annotations

from .aktor import harus
from .benih import BULUNGAN


def test_setiap_peran_benih_dapat_masuk(admin, verifikator, operator, operator_lain, operator_provinsi):
    for aktor in (admin, verifikator, operator, operator_lain, operator_provinsi):
        assert harus(aktor.get("/api/v1/auth/saya"), 200).json()["username"] == aktor.username


def test_perubahan_satu_tes_tidak_bocor_bagian_1(admin):
    harus(admin.buat_akun("penanda.isolasi", "OPERATOR", BULUNGAN), 200)


def test_perubahan_satu_tes_tidak_bocor_bagian_2(admin):
    daftar = harus(admin.get("/api/v1/admin/pengguna"), 200).json()["data"]
    assert "penanda.isolasi" not in {akun["username"] for akun in daftar}
```

- [ ] **Step 9: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario tests/api/test_unggahan.py tests/api/test_usulan_massal.py -q`
Expected: semua PASS (3 tes baru + tes lama tetap lulus setelah pemindahan pembuat berkas). Lalu `ruff check tests && ruff format --check tests`.

- [ ] **Step 10: Commit** (bila diizinkan)

```bash
git add pyproject.toml tests/skenario tests/api/test_unggahan.py tests/api/test_usulan_massal.py
git commit -m "test: fondasi dunia skenario dengan DB segar per tes dan Aktor HTTP"
```

### Task 3: Katalog kasus batas dan penegaknya

**Files:**
- Create: `docs/pengujian/katalog-kasus-batas.md`, `tests/unit/test_katalog_kasus.py`
- Modify (hanya menambah dekorator dan `import pytest` bila belum ada): `tests/api/test_admin_indikator.py`, `tests/api/test_unggahan.py`, `tests/api/test_usulan_periode.py`, `tests/api/test_usulan_massal.py`, `tests/api/test_kontrak.py`, `tests/api/test_keamanan_http.py`, `tests/unit/test_keamanan.py`, `tests/integrasi/test_alur_verifikasi.py`, `tests/integrasi/test_service_usulan_massal.py`

**Interfaces:**
- Produces: `tests/unit/test_katalog_kasus.py` dengan `_id_katalog() -> set[str]` dan `_id_penanda() -> dict[str, list[str]]` (Task 13 menambah tes kelengkapan memakai keduanya).

- [ ] **Step 1: Tulis katalog**

`docs/pengujian/katalog-kasus-batas.md` berisi:
```markdown
# Katalog Kasus Batas — Admin & Operator

Sumber resmi kasus batas skenario operasional. Setiap baris `KB-nn` wajib
dibuktikan minimal satu tes ber-penanda `@pytest.mark.kasus("KB-nn")`, dan
setiap penanda wajib ada di sini — `tests/unit/test_katalog_kasus.py`
menegakkannya dua arah. Cari tes sebuah kasus dengan
`grep -rn 'kasus("KB-07"' tests`.

Tanda: **A** tes sudah ada sebelum katalog · **B** tes baru · **P** perbaikan + tes baru.
```
lalu **salin apa adanya** seluruh isi bagian `## Katalog kasus batas` dari
`docs/superpowers/specs/2026-09-13-skenario-uji-admin-operator-design.md`
(mulai subjudul `### Akun & sesi (Admin)` sampai akhir tabel `### Alur lintas peran`),
dengan subjudul diturunkan menjadi `##`. Setiap baris tabel harus diawali `| KB-nn |`.

- [ ] **Step 2: Tulis tes penegak (arah penanda → katalog)**

`tests/unit/test_katalog_kasus.py`:
```python
"""Katalog kasus batas dan penanda `kasus` pada tes harus cocok.

Tanpa ikatan ini katalog membusuk: kasus baru ditulis di dokumen tanpa tes,
atau tes menandai ID yang sudah dihapus dari katalog.
"""

from __future__ import annotations

import re
from pathlib import Path

AKAR = Path(__file__).resolve().parents[2]
KATALOG = AKAR / "docs" / "pengujian" / "katalog-kasus-batas.md"
POLA_BARIS_KATALOG = re.compile(r"^\| (KB-\d{2}) \|", re.MULTILINE)
POLA_PENANDA = re.compile(r"mark\.kasus\(([^)]*)\)")
POLA_ID = re.compile(r"KB-\d{2}")


def _id_katalog() -> set[str]:
    return set(POLA_BARIS_KATALOG.findall(KATALOG.read_text(encoding="utf-8")))


def _id_penanda() -> dict[str, list[str]]:
    """ID kasus -> berkas tes yang menandainya."""
    hasil: dict[str, list[str]] = {}
    for berkas in sorted((AKAR / "tests").rglob("test_*.py")):
        for argumen in POLA_PENANDA.findall(berkas.read_text(encoding="utf-8")):
            for id_kasus in POLA_ID.findall(argumen):
                hasil.setdefault(id_kasus, []).append(str(berkas.relative_to(AKAR)))
    return hasil


def test_katalog_memuat_49_kasus():
    assert len(_id_katalog()) == 49


def test_setiap_penanda_ada_di_katalog():
    asing = sorted(set(_id_penanda()) - _id_katalog())
    assert not asing, f"penanda tanpa baris katalog: {asing}"
```

- [ ] **Step 3: Jalankan**

Run: `python -m pytest tests/unit/test_katalog_kasus.py -q`
Expected: 2 PASS (belum ada penanda sama sekali, jadi arah kedua kosong).

- [ ] **Step 4: Tandai tes lama berstatus A**

Tambahkan dekorator tepat di atas `def` masing-masing (dan `import pytest` di blok impor bila belum ada):

| Dekorator | Tes |
|---|---|
| `@pytest.mark.kasus("KB-14")` | `tests/api/test_admin_indikator.py`: `test_buat_indikator_id_tidak_konsisten_ditolak_422`, `test_buat_indikator_duplikat_ditolak_409`, `test_pilihan_klasifikasi_di_luar_master_ditolak` |
| `@pytest.mark.kasus("KB-15")` | `tests/api/test_admin_indikator.py`: `test_bulan_rilis_tidak_cocok_ditolak_422`, `test_periodisitas_asing_ditolak_422` |
| `@pytest.mark.kasus("KB-16")` | `tests/api/test_admin_indikator.py`: `test_hapus_tanpa_konfirmasi_ditolak` |
| `@pytest.mark.kasus("KB-19")` | `tests/api/test_admin_indikator.py`: `test_hapus_ikut_membuang_histori_nilainya` |
| `@pytest.mark.kasus("KB-22")` | `tests/api/test_unggahan.py`: `test_ekstensi_selain_xlsx_ditolak_422`, `test_xls_lama_ditolak_dengan_pesan_khusus`, `test_berkas_teks_berganti_nama_xlsx_ditolak_422_bukan_500` |
| `@pytest.mark.kasus("KB-24")` | `tests/api/test_unggahan.py`: `test_setuju_dua_kali_menghasilkan_404` |
| `@pytest.mark.kasus("KB-27")` | `tests/api/test_unggahan.py`: `test_nilai_hasil_verifikasi_dilindungi_dari_unggahan` |
| `@pytest.mark.kasus("KB-10")` | `tests/api/test_keamanan_http.py`: `test_akun_berbendera_diblokir_sampai_sandi_diganti` |
| `@pytest.mark.kasus("KB-37")` | `tests/api/test_keamanan_http.py`: `test_bukti_dukung_tidak_dapat_diakses_tanpa_peran` |
| `@pytest.mark.kasus("KB-29")` | `tests/api/test_kontrak.py`: `test_operator_tidak_boleh_usulan_tanpa_bukti` |
| `@pytest.mark.kasus("KB-38")` | `tests/api/test_kontrak.py`: `test_admin_tidak_boleh_memutuskan_usulan` |
| `@pytest.mark.kasus("KB-30")` | `tests/unit/test_keamanan.py`: `test_path_traversal_ditolak`, `test_nama_berkas_unggahan_tidak_dapat_menembus_direktori` |
| `@pytest.mark.kasus("KB-32")` | `tests/api/test_usulan_periode.py`: `test_realisasi_semesteran_tanpa_periode_ditolak`, `test_target_tidak_boleh_berperiode`, `test_periode_di_luar_rentang_ditolak`, `test_indikator_tahunan_menolak_periode` |
| `@pytest.mark.kasus("KB-39")` | `tests/integrasi/test_alur_verifikasi.py`: `test_persetujuan_menulis_tepat_satu_baris`, `test_penolakan_tidak_menyentuh_angka_publik`, `test_usulan_yang_sudah_diputus_tidak_dapat_diputus_ulang` |
| `@pytest.mark.kasus("KB-40")` | `tests/api/test_usulan_massal.py`: `test_operator_unduh_template`, `test_admin_tidak_bisa_unggah_massal` |
| `@pytest.mark.kasus("KB-41")` | `tests/api/test_usulan_massal.py`: `test_unggah_tanpa_bukti_ditolak_422`, `test_berkas_bukan_xlsx_ditolak` |
| `@pytest.mark.kasus("KB-42")` | `tests/api/test_usulan_massal.py`: `test_sheet_wilayah_lain_tidak_diproses`; `tests/integrasi/test_service_usulan_massal.py`: `test_indikator_tak_dikenal_ditolak`, `test_sheet_wilayah_lain_ditolak_dengan_pesan_wilayah` |
| `@pytest.mark.kasus("KB-44")` | `tests/api/test_usulan_massal.py`: `test_tolak_wajib_beralasan_dan_tidak_mengubah_nilai`, `test_verifikator_menyetujui_lalu_keputusan_kedua_404` |
| `@pytest.mark.kasus("KB-45")` | `tests/api/test_usulan_massal.py`: `test_batch_kedua_mengoreksi_batch_pertama` |
| `@pytest.mark.kasus("KB-47")` | `tests/api/test_usulan_massal.py`: `test_batch_milik_operator_lain_tidak_dapat_dibuka`, `test_daftar_massal_operator_hanya_miliknya` |

Pada tes ber-`@pytest.mark.parametrize`, letakkan penanda `kasus` di atas `parametrize`.

- [ ] **Step 5: Jalankan seluruh suite**

Run: `python -m pytest -q`
Expected: jumlah lulus = baseline Task 1 + 5 (3 dari Task 2, 2 dari Task 3); tidak ada yang merah. `ruff check tests`.

- [ ] **Step 6: Commit** (bila diizinkan)

```bash
git add docs/pengujian/katalog-kasus-batas.md tests/unit/test_katalog_kasus.py tests/api tests/unit/test_keamanan.py tests/integrasi/test_alur_verifikasi.py tests/integrasi/test_service_usulan_massal.py
git commit -m "test: katalog kasus batas dan penanda kasus pada tes yang sudah ada"
```

---

### Task 4: Skenario akun dan sesi (KB-01, 03, 05–10, 12, 13)

Semua tes di tugas ini harus **lulus tanpa perubahan kode produksi** — mereka mengunci perilaku yang sudah benar. Tes merah = cacat di luar katalog → berhenti dan laporkan.

**Files:**
- Create: `tests/skenario/test_admin_akun.py`

**Interfaces:**
- Consumes: fixture `dunia`, `admin`, `operator`; `harus`; konstanta `benih`.

- [ ] **Step 1: Tulis tes**

`tests/skenario/test_admin_akun.py`:
```python
"""Skenario admin mengelola akun, dan dampaknya pada sesi pengguna."""

from __future__ import annotations

import pytest

from .aktor import harus
from .benih import BULUNGAN, MALINAU, NUNUKAN, SANDI, SANDI_AWAL, SANDI_RESET

SANDI_BARU = "Sandi-Baru-Operator-2026!"


@pytest.mark.kasus("KB-01")
def test_admin_membuat_operator_kabupaten_yang_wajib_ganti_sandi(dunia, admin):
    harus(admin.buat_akun("operator.baru", "OPERATOR", BULUNGAN), 200)
    baru = dunia.aktor("operator.baru", SANDI_AWAL, masuk=False)
    assert harus(baru.masuk(), 200).json()["harus_ganti_password"] is True
    assert baru.get("/api/v1/admin/usulan").status_code == 403


@pytest.mark.kasus("KB-03")
@pytest.mark.parametrize("wilayah", [BULUNGAN, None])
def test_verifikator_hanya_boleh_di_provinsi(admin, wilayah):
    assert admin.buat_akun("verifikator.salah", "VERIFIKATOR", wilayah).status_code == 422


@pytest.mark.kasus("KB-05")
@pytest.mark.parametrize("wilayah", ["9999", NUNUKAN, None])
def test_operator_butuh_wilayah_yang_ada_dan_aktif(admin, wilayah):
    assert admin.buat_akun("operator.salah", "OPERATOR", wilayah).status_code == 422


@pytest.mark.kasus("KB-06")
def test_username_ganda_ditolak_tetapi_beda_huruf_dianggap_akun_lain(admin):
    harus(admin.buat_akun("operator.kembar", "OPERATOR", BULUNGAN), 200)
    assert admin.buat_akun("operator.kembar", "OPERATOR", MALINAU).status_code == 409
    # Dikunci (spec KB-06): username dicocokkan persis, peka huruf besar-kecil.
    harus(admin.buat_akun("Operator.Kembar", "OPERATOR", MALINAU), 200)


@pytest.mark.kasus("KB-07")
def test_sandi_awal_terlalu_pendek_ditolak(admin):
    assert admin.buat_akun("operator.pendek", "OPERATOR", BULUNGAN, sandi="pendek123").status_code == 422


@pytest.mark.kasus("KB-08")
def test_akun_nonaktif_kehilangan_seluruh_jalur_sesi(admin, operator):
    pengguna_id = admin.id_akun("operator.6501")
    harus(admin.ubah_status(pengguna_id, False), 200)

    assert operator.get("/api/v1/auth/saya").status_code == 401
    assert operator.segarkan().status_code == 401
    assert operator.masuk().status_code == 401

    harus(admin.ubah_status(pengguna_id, True), 200)
    harus(operator.masuk(), 200)


@pytest.mark.kasus("KB-09")
def test_admin_tidak_bisa_menonaktifkan_diri_tetapi_boleh_admin_lain(admin):
    assert admin.ubah_status(admin.id_akun("admin"), False).status_code == 422
    harus(admin.ubah_status(admin.id_akun("admin.dua"), False), 200)


@pytest.mark.kasus("KB-10")
def test_reset_sandi_memaksa_ganti_sebelum_bekerja(admin, operator):
    harus(admin.reset_sandi(admin.id_akun("operator.6501"), SANDI_RESET), 200)

    assert operator.masuk(SANDI).status_code == 401
    harus(operator.masuk(SANDI_RESET), 200)
    assert operator.get("/api/v1/admin/usulan").status_code == 403
    assert operator.get("/api/v1/usulan-massal").status_code == 403

    harus(operator.ganti_sandi(SANDI_RESET, SANDI_BARU), 200)
    harus(operator.get("/api/v1/admin/usulan"), 200)


@pytest.mark.kasus("KB-12")
def test_ganti_sandi_dengan_sandi_lama_salah(operator):
    assert operator.ganti_sandi("Sandi-Yang-Salah-2026!", SANDI_BARU).status_code == 401


@pytest.mark.kasus("KB-13")
def test_akun_yang_tidak_ada(admin):
    assert admin.ubah_status(99999, False).status_code == 404
    assert admin.reset_sandi(99999, SANDI_RESET).status_code == 404
```

- [ ] **Step 2: Jalankan**

Run: `python -m pytest tests/skenario/test_admin_akun.py -v`
Expected: semua PASS. Bila ada yang FAIL: berhenti dan laporkan (cacat di luar katalog).

- [ ] **Step 3: Commit** (bila diizinkan)

```bash
git add tests/skenario/test_admin_akun.py
git commit -m "test: skenario admin mengelola akun dan sesi pengguna"
```

### Task 5: Skenario usulan tunggal (KB-28, 29, 31, 35–38)

Semua tes di tugas ini harus **lulus tanpa perubahan kode produksi**.

**Files:**
- Create: `tests/skenario/test_operator_usulan.py`

**Interfaces:**
- Consumes: fixture `dunia`, `admin`, `verifikator`, `operator`, `operator_lain`; `Aktor.kirim_usulan/putuskan/daftar_usulan/get`; `skenario.berkas.PNG_MINI`, `bukti_pdf`.
- Produces: helper `_baris_usulan(aktor, usulan_id) -> dict` (lokal di berkas ini; Task 11 menambah tes ke berkas yang sama).

- [ ] **Step 1: Tulis tes**

`tests/skenario/test_operator_usulan.py`:
```python
"""Skenario operator (dan admin) mengirim usulan nilai tunggal."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from backend.app.config import settings
from backend.app.models import JenisNilai, LogPerubahan, NilaiIndikator

from .aktor import harus
from .benih import BULUNGAN, MALINAU, PROVINSI
from .berkas import PNG_MINI, bukti_pdf


def _baris_usulan(aktor, usulan_id: int) -> dict:
    return next(baris for baris in aktor.daftar_usulan() if baris["id"] == usulan_id)


@pytest.mark.kasus("KB-28")
@pytest.mark.parametrize("jenis", ["realisasi", "target"])
def test_operator_terkunci_ke_wilayahnya_sendiri(operator, jenis):
    respons = harus(operator.kirim_usulan("ISV-001", jenis=jenis, wilayah_kode=MALINAU), 200)
    assert respons.json()["status"] == "MENUNGGU_VERIFIKASI"
    assert _baris_usulan(operator, respons.json()["id"])["wilayah_kode"] == BULUNGAN


@pytest.mark.kasus("KB-29")
def test_bukti_berformat_asing_ditolak(operator):
    respons = operator.kirim_usulan(bukti=[("catatan.txt", b"teks biasa", "text/plain")])
    assert respons.status_code == 422


@pytest.mark.kasus("KB-29")
def test_bukti_melebihi_batas_ukuran_413(operator, monkeypatch):
    monkeypatch.setattr(settings, "max_bukti_bytes", 4)
    assert operator.kirim_usulan(bukti=[bukti_pdf()]).status_code == 413


@pytest.mark.kasus("KB-29")
def test_beberapa_bukti_sekaligus_diterima(operator):
    respons = harus(operator.kirim_usulan(bukti=[bukti_pdf(), ("foto.png", PNG_MINI, "image/png")]), 200)
    assert respons.json()["jumlah_bukti"] == 2


@pytest.mark.kasus("KB-31")
def test_mime_klien_dipercaya_tetapi_disajikan_nosniff(operator):
    # Dikunci (spec KB-31): isi tidak dicocokkan dengan klaim MIME, tetapi
    # `nosniff` mencegah peramban menafsirkannya sebagai HTML.
    palsu = ("gambar.png", b"<html>bukan gambar</html>", "image/png")
    usulan_id = harus(operator.kirim_usulan(bukti=[palsu]), 200).json()["id"]
    daftar = harus(operator.get(f"/api/v1/admin/usulan/{usulan_id}/bukti"), 200).json()["data"]
    berkas = harus(operator.get(f"/api/v1/admin/usulan/{usulan_id}/bukti/{daftar[0]['id']}"), 200)
    assert berkas.headers["content-type"].startswith("image/png")
    assert berkas.headers["x-content-type-options"] == "nosniff"


@pytest.mark.kasus("KB-35")
def test_indikator_tak_dikenal_404(operator):
    assert operator.kirim_usulan("ISV-404").status_code == 404


@pytest.mark.kasus("KB-35")
def test_indikator_belum_terverifikasi_tetap_diterima(operator):
    # Dikunci: status verifikasi indikator hanya menyaring tampilan publik.
    harus(operator.kirim_usulan("IUP-002"), 200)


@pytest.mark.kasus("KB-36")
def test_dua_usulan_kunci_sama_keputusan_terakhir_menang(dunia, operator, verifikator):
    pertama = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="10"), 200).json()["id"]
    kedua = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="20"), 200).json()["id"]
    harus(verifikator.putuskan(pertama, "DISETUJUI"), 200)
    harus(verifikator.putuskan(kedua, "DISETUJUI"), 200)

    with dunia.sesi() as sesi:
        baris = sesi.scalars(
            select(NilaiIndikator).where(
                NilaiIndikator.id_indikator == "ISV-001",
                NilaiIndikator.wilayah_kode == BULUNGAN,
                NilaiIndikator.tahun == 2024,
                NilaiIndikator.jenis == JenisNilai.REALISASI,
                NilaiIndikator.periode.is_(None),
            )
        ).all()
        log = sesi.scalars(
            select(LogPerubahan).where(LogPerubahan.referensi_id.in_([str(pertama), str(kedua)]))
        ).all()
    assert len(baris) == 1
    assert baris[0].nilai == 20.0
    assert baris[0].usulan_id == kedua
    assert len(log) == 2


@pytest.mark.kasus("KB-37")
def test_operator_tidak_menjangkau_usulan_operator_lain(operator, operator_lain):
    milik_lain = harus(operator_lain.kirim_usulan("ISV-001"), 200).json()["id"]
    assert milik_lain not in {baris["id"] for baris in operator.daftar_usulan()}
    assert operator.get(f"/api/v1/admin/usulan/{milik_lain}/bukti").status_code == 403
    assert operator.putuskan(milik_lain, "DISETUJUI").status_code == 403


@pytest.mark.kasus("KB-38")
def test_admin_mengusulkan_wajib_menyebut_wilayah(admin):
    assert admin.kirim_usulan("ISV-001").status_code == 422
    harus(admin.kirim_usulan("ISV-001", wilayah_kode=PROVINSI), 200)
```

- [ ] **Step 2: Jalankan**

Run: `python -m pytest tests/skenario/test_operator_usulan.py -v`
Expected: semua PASS. FAIL → berhenti dan laporkan.

- [ ] **Step 3: Commit** (bila diizinkan)

```bash
git add tests/skenario/test_operator_usulan.py
git commit -m "test: skenario operator mengirim usulan tunggal"
```

---

### Task 6: Skenario indikator, unggahan, massal, dan lintas peran yang sudah benar (KB-20, 23, 41, 46, 48, 49)

Semua tes di tugas ini harus **lulus tanpa perubahan kode produksi**.

**Files:**
- Create: `tests/skenario/test_admin_indikator.py`, `tests/skenario/test_admin_unggahan.py`, `tests/skenario/test_operator_massal.py`, `tests/skenario/test_alur_lintas_peran.py`

**Interfaces:**
- Consumes: fixture `dunia`, `admin`, `verifikator`, `operator`, `publik`; `workbook_master`, `workbook_pemenuhan`.
- Produces: helper `nilai_publik(publik, id_indikator, wilayah, tahun) -> float | None` di `test_alur_lintas_peran.py`.

- [ ] **Step 1: Tulis tes indikator**

`tests/skenario/test_admin_indikator.py`:
```python
"""Skenario admin mengelola indikator."""

from __future__ import annotations

import pytest

from backend.app.models import Indikator

from .aktor import harus


@pytest.mark.kasus("KB-20")
def test_koreksi_arah_baik_menandai_terverifikasi_dan_tercatat(dunia, admin):
    respons = harus(admin.koreksi_arah_baik("IUP-001", "TURUN"), 200)
    assert respons.json()["arah_baik"] == "TURUN"

    with dunia.sesi() as sesi:
        indikator = sesi.get(Indikator, "IUP-001")
        assert indikator.arah_baik == "TURUN"
        assert indikator.arah_baik_terverifikasi is True
    log = harus(admin.get("/api/v1/admin/log"), 200).json()["data"]
    assert any(baris["field"] == "arah_baik" and baris["id_indikator"] == "IUP-001" for baris in log)


@pytest.mark.kasus("KB-20")
@pytest.mark.parametrize("arah", ["naik", "MENDATAR"])
def test_arah_baik_selain_naik_turun_ditolak(admin, arah):
    assert admin.koreksi_arah_baik("IUP-001", arah).status_code == 422


@pytest.mark.kasus("KB-20")
def test_arah_baik_indikator_tak_dikenal_404(admin):
    assert admin.koreksi_arah_baik("ISV-404", "NAIK").status_code == 404
```

- [ ] **Step 2: Tulis tes unggahan**

`tests/skenario/test_admin_unggahan.py`:
```python
"""Skenario admin mengunggah Excel master indikator."""

from __future__ import annotations

import pytest

from backend.app.config import settings


@pytest.mark.kasus("KB-23")
def test_unggahan_melebihi_batas_ukuran_413(admin, monkeypatch):
    monkeypatch.setattr(settings, "max_unggah_bytes", 1024)
    assert admin.unggah_admin(b"x" * 2048).status_code == 413
```

- [ ] **Step 3: Tulis tes massal**

`tests/skenario/test_operator_massal.py`:
```python
"""Skenario operator mengirim berkas Pemenuhan Data (usulan massal)."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from backend.app.config import settings
from backend.app.models import JenisNilai, NilaiIndikator

from .aktor import harus
from .benih import BULUNGAN
from .berkas import workbook_pemenuhan


@pytest.mark.kasus("KB-41")
def test_berkas_massal_melebihi_batas_ukuran_413(operator, monkeypatch):
    monkeypatch.setattr(settings, "max_unggah_bytes", 1024)
    assert operator.unggah_massal(b"x" * 2048).status_code == 413


@pytest.mark.kasus("KB-46")
def test_batch_menimpa_nilai_usulan_tunggal_dengan_asal_terlihat(dunia, operator, verifikator):
    usulan_id = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="150"), 200).json()["id"]
    harus(verifikator.putuskan(usulan_id, "DISETUJUI"), 200)

    batch = harus(operator.unggah_massal(workbook_pemenuhan(BULUNGAN, nilai_2024=209.057)), 200).json()
    berubah = [
        baris
        for baris in batch["diff"]["nilai_berubah"]
        if baris["id"] == "ISV-001" and baris["tahun"] == 2024 and baris["jenis"] == "realisasi"
    ]
    assert berubah and berubah[0]["asal"] == f"usulan#{usulan_id}"

    harus(verifikator.putuskan_massal(batch["id"], "DISETUJUI"), 200)
    with dunia.sesi() as sesi:
        baris = sesi.scalars(
            select(NilaiIndikator).where(
                NilaiIndikator.id_indikator == "ISV-001",
                NilaiIndikator.wilayah_kode == BULUNGAN,
                NilaiIndikator.tahun == 2024,
                NilaiIndikator.jenis == JenisNilai.REALISASI,
                NilaiIndikator.periode.is_(None),
            )
        ).one()
    assert baris.nilai == 209.057
    # Dikunci (spec KB-46): batch tidak membawa provenansi usulan tunggal.
    assert baris.usulan_id is None
```

- [ ] **Step 4: Tulis tes lintas peran**

`tests/skenario/test_alur_lintas_peran.py`:
```python
"""Alur lintas peran: dari akun baru sampai angka yang dibaca publik."""

from __future__ import annotations

import pytest

from .aktor import harus
from .benih import BULUNGAN, MALINAU, NILAI_BULUNGAN_2024, SANDI_AWAL


def nilai_publik(publik, id_indikator: str, wilayah: str, tahun: int) -> float | None:
    """Angka yang dilihat halaman Capaian untuk satu wilayah dan tahun."""
    respons = harus(
        publik.get(f"/api/v1/capaian-explorer/{id_indikator}", params={"wilayah_kode": wilayah, "tahun": tahun}),
        200,
    )
    return respons.json()["nilai_tahun"]


@pytest.mark.kasus("KB-48")
def test_operator_baru_sampai_angka_tampil_di_capaian_wilayah(dunia, admin, verifikator, publik):
    assert nilai_publik(publik, "ISV-001", MALINAU, 2024) is None

    harus(admin.buat_akun("operator.alur", "OPERATOR", MALINAU), 200)
    baru = dunia.aktor("operator.alur", SANDI_AWAL)
    harus(baru.ganti_sandi(SANDI_AWAL, "Sandi-Operator-Alur-2026!"), 200)
    usulan_id = harus(baru.kirim_usulan("ISV-001", tahun=2024, nilai="321.5"), 200).json()["id"]
    assert nilai_publik(publik, "ISV-001", MALINAU, 2024) is None

    harus(verifikator.putuskan(usulan_id, "DISETUJUI"), 200)
    assert nilai_publik(publik, "ISV-001", MALINAU, 2024) == 321.5


@pytest.mark.kasus("KB-49")
def test_penolakan_terlihat_operator_dan_angka_publik_tetap(operator, verifikator, publik):
    assert nilai_publik(publik, "ISV-001", BULUNGAN, 2024) == NILAI_BULUNGAN_2024

    usulan_id = harus(operator.kirim_usulan("ISV-001", tahun=2024, nilai="55"), 200).json()["id"]
    harus(verifikator.putuskan(usulan_id, "DITOLAK", "Sumber belum resmi"), 200)

    baris = next(x for x in operator.daftar_usulan() if x["id"] == usulan_id)
    assert baris["status"] == "DITOLAK"
    assert baris["alasan_verifikasi"] == "Sumber belum resmi"
    assert nilai_publik(publik, "ISV-001", BULUNGAN, 2024) == NILAI_BULUNGAN_2024
```

- [ ] **Step 5: Jalankan**

Run: `python -m pytest tests/skenario -v`
Expected: semua PASS. FAIL → berhenti dan laporkan.

- [ ] **Step 6: Commit** (bila diizinkan)

```bash
git add tests/skenario/test_admin_indikator.py tests/skenario/test_admin_unggahan.py tests/skenario/test_operator_massal.py tests/skenario/test_alur_lintas_peran.py
git commit -m "test: skenario indikator, unggahan, massal, dan alur lintas peran"
```

### Task 7: P-1 — Peran akun dan wilayah usulan massal (KB-04, KB-02)

**Files:**
- Modify: `backend/app/services/pengguna.py:14,28`, `backend/app/services/usulan_massal.py` (impor + fungsi baru), `backend/app/routers/usulan_massal.py:41-45`
- Test: `tests/skenario/test_admin_akun.py`, `tests/skenario/test_operator_massal.py`

**Interfaces:**
- Produces: `services.usulan_massal.periksa_wilayah_massal(wilayah_kode: str) -> Penolakan | None`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di akhir `tests/skenario/test_admin_akun.py`:
```python
@pytest.mark.kasus("KB-04")
@pytest.mark.parametrize("peran", ["PENGUNJUNG", "SUPERADMIN"])
def test_peran_di_luar_peran_internal_ditolak(admin, peran):
    # PENGUNJUNG adalah peran semu tamu; akun ber-peran itu terkunci selamanya
    # karena rute ganti sandi hanya menerima PERAN_INTERNAL.
    assert admin.buat_akun("akun.aneh", peran, BULUNGAN).status_code == 422
```

Tambahkan di akhir `tests/skenario/test_operator_massal.py` (dan tambahkan `PROVINSI` ke impor `from .benih import ...`):
```python
@pytest.mark.kasus("KB-02")
def test_operator_provinsi_tidak_memakai_usulan_massal(operator_provinsi):
    template = operator_provinsi.unduh_template()
    assert template.status_code == 422
    assert "kabupaten/kota" in template.json()["detail"]
    assert operator_provinsi.unggah_massal(workbook_pemenuhan(PROVINSI)).status_code == 422


@pytest.mark.kasus("KB-02")
def test_operator_provinsi_tetap_boleh_usulan_tunggal(operator_provinsi):
    usulan_id = harus(operator_provinsi.kirim_usulan("ISV-001", nilai="101.5"), 200).json()["id"]
    baris = next(x for x in operator_provinsi.daftar_usulan() if x["id"] == usulan_id)
    assert baris["wilayah_kode"] == PROVINSI
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `python -m pytest tests/skenario -k "peran_di_luar or operator_provinsi" -v`
Expected: `test_peran_di_luar_peran_internal_ditolak[PENGUNJUNG]` FAIL (200 ≠ 422) dan `test_operator_provinsi_tidak_memakai_usulan_massal` FAIL (template 200). Varian `SUPERADMIN` dan usulan tunggal provinsi sudah PASS.

- [ ] **Step 3: Perbaiki aturan peran**

Di `backend/app/services/pengguna.py`:
- ganti impor `from ..models import KODE_PROVINSI, PERAN, Pengguna, Peran` menjadi `from ..models import KODE_PROVINSI, Pengguna, Peran`;
- ubah impor security menjadi `from ..security import PERAN_INTERNAL, PESAN_PANJANG_PASSWORD, hash_password, password_memenuhi_syarat`;
- di `periksa_pembuatan`, ganti
```python
    if peran not in tuple(PERAN):
        return Penolakan(422, "Peran tidak valid")
```
menjadi
```python
    # PERAN_INTERNAL, bukan PERAN: PENGUNJUNG adalah peran semu tamu, dan akun
    # ber-peran itu tidak akan pernah bisa memakai rute ganti sandi.
    if peran not in PERAN_INTERNAL:
        return Penolakan(422, "Peran tidak valid")
```

- [ ] **Step 4: Tambahkan aturan wilayah massal**

Di `backend/app/services/usulan_massal.py`: ubah `from ..models import StatusVerifikasi` menjadi `from ..models import KODE_PROVINSI, StatusVerifikasi`, tambahkan `from . import Penolakan` di atas `from . import bukti as svc_bukti`, lalu tambahkan fungsi ini tepat di atas `def susun_template`:
```python
def periksa_wilayah_massal(wilayah_kode: str) -> Penolakan | None:
    """Pemenuhan Data adalah berkas kab/kota (workbook.yaml bagian `pemenuhan`).

    Nilai massal masuk tanpa `usulan_id`, jadi angka provinsi yang lewat jalur
    ini kehilangan perlindungan dari unggahan Excel admin. Operator provinsi
    mengirim angkanya lewat usulan tunggal, yang tercatat asal usulannya.
    """
    if wilayah_kode == KODE_PROVINSI:
        return Penolakan(422, "Usulan massal hanya untuk kabupaten/kota; angka provinsi dikirim lewat usulan tunggal")
    return None
```

Di `backend/app/routers/usulan_massal.py`, ubah `_wilayah_operator` menjadi:
```python
def _wilayah_operator(pengguna: ProfilPengguna) -> str:
    """Operator tanpa wilayah tidak punya sheet; operator provinsi tidak memakai jalur massal."""
    if not pengguna.wilayah_kode:
        raise HTTPException(422, "Akun operator belum terikat ke satu wilayah")
    penolakan = svc.periksa_wilayah_massal(pengguna.wilayah_kode)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
    return pengguna.wilayah_kode
```

- [ ] **Step 5: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario tests/api/test_usulan_massal.py tests/api/test_keamanan_http.py tests/unit/test_arsitektur.py -q`
Expected: semua PASS. Lalu `ruff check backend tests && mypy backend src`.

- [ ] **Step 6: Commit** (bila diizinkan)

```bash
git add backend/app/services/pengguna.py backend/app/services/usulan_massal.py backend/app/routers/usulan_massal.py tests/skenario/test_admin_akun.py tests/skenario/test_operator_massal.py
git commit -m "fix: tolak akun ber-peran tamu dan batasi usulan massal ke kabupaten/kota"
```

---

### Task 8: P-2 — Ganti sandi ke sandi yang sama (KB-11)

**Files:**
- Modify: `backend/app/services/auth.py` (konstanta pesan + `ganti_password`)
- Test: `tests/skenario/test_admin_akun.py`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di akhir `tests/skenario/test_admin_akun.py`:
```python
@pytest.mark.kasus("KB-11")
def test_ganti_sandi_ke_sandi_yang_sama_ditolak(admin, operator):
    assert operator.ganti_sandi(SANDI, SANDI).status_code == 422

    # Jalur yang paling berbahaya: sandi reset yang diketahui admin tidak boleh
    # "diganti" menjadi dirinya sendiri untuk melewati kewajiban ganti sandi.
    harus(admin.reset_sandi(admin.id_akun("operator.6501"), SANDI_RESET), 200)
    harus(operator.masuk(SANDI_RESET), 200)
    respons = operator.ganti_sandi(SANDI_RESET, SANDI_RESET)
    assert respons.status_code == 422
    assert "berbeda" in respons.json()["detail"]
    assert operator.get("/api/v1/admin/usulan").status_code == 403
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `python -m pytest tests/skenario/test_admin_akun.py -k sama -v`
Expected: FAIL (200 ≠ 422).

- [ ] **Step 3: Perbaiki**

Di `backend/app/services/auth.py`, tambahkan di bawah `PESAN_SANDI_LAMA_SALAH`:
```python
PESAN_SANDI_SAMA = "Kata sandi baru harus berbeda dari yang lama"
```
dan di `ganti_password`, tepat setelah blok `if not verifikasi_password(password_lama, ...)`:
```python
    # Tanpa pagar ini, sandi reset yang diketahui admin bisa "diganti" menjadi
    # dirinya sendiri dan kewajiban ganti sandi kehilangan maknanya.
    if verifikasi_password(password_baru, akun.password_hash):
        catat_peristiwa("ganti_password", pengguna_id=akun.id, hasil="sandi_sama")
        return Ditolak(422, PESAN_SANDI_SAMA)
```

- [ ] **Step 4: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario/test_admin_akun.py tests/api/test_keamanan_http.py tests/unit/test_keamanan.py -q`
Expected: semua PASS.

- [ ] **Step 5: Commit** (bila diizinkan)

```bash
git add backend/app/services/auth.py tests/skenario/test_admin_akun.py
git commit -m "fix: tolak ganti sandi ke sandi yang sama"
```

---

### Task 9: P-3 — Hapus indikator yang masih punya antrean (KB-17, KB-18)

**Files:**
- Modify: `backend/app/repositories/tata_kelola.py` (dua fungsi baru di bawah `punya_usulan`), `backend/app/services/indikator.py` (impor `json` + dua fungsi), `backend/app/routers/admin.py:228-241`, `tests/api/test_admin_indikator.py` (dua tes lama)
- Test: `tests/skenario/test_admin_indikator.py`

**Interfaces:**
- Produces: `repositories.tata_kelola.hitung_usulan_menunggu(session, id_indikator: str) -> int`, `repositories.tata_kelola.diff_massal_menunggu(session) -> list[str | None]`, `services.indikator.periksa_antrean_penghapusan(session, id_indikator: str) -> Penolakan | None`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di `tests/skenario/test_admin_indikator.py` (impor tambahan: `from .benih import BULUNGAN` dan `from .berkas import workbook_pemenuhan`):
```python
@pytest.mark.kasus("KB-17")
def test_hapus_ditolak_selama_usulan_tunggal_menunggu(admin, operator, verifikator):
    usulan_id = harus(operator.kirim_usulan("ISV-001"), 200).json()["id"]

    respons = admin.hapus_indikator("ISV-001")
    assert respons.status_code == 409
    assert "1 usulan menunggu" in respons.json()["detail"]

    harus(verifikator.putuskan(usulan_id, "DITOLAK", "uji hapus"), 200)
    harus(admin.hapus_indikator("ISV-001"), 200)


@pytest.mark.kasus("KB-18")
def test_hapus_ditolak_selama_batch_massal_menunggu_memuat_indikator(admin, operator, verifikator):
    batch_id = harus(operator.unggah_massal(workbook_pemenuhan(BULUNGAN)), 200).json()["id"]

    assert admin.hapus_indikator("ISV-002").status_code == 409
    # Hanya indikator yang disebut berkas yang tertahan.
    harus(admin.hapus_indikator("ISV-003"), 200)

    harus(verifikator.putuskan_massal(batch_id, "DITOLAK", "uji hapus"), 200)
    harus(admin.hapus_indikator("ISV-002"), 200)
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `python -m pytest tests/skenario/test_admin_indikator.py -k hapus -v`
Expected: keduanya FAIL (hapus menjawab 200, bukan 409).

- [ ] **Step 3: Tambahkan query repository**

Di `backend/app/repositories/tata_kelola.py`, di bawah `punya_usulan`:
```python
def hitung_usulan_menunggu(session: Session, id_indikator: str) -> int:
    stmt = (
        select(func.count())
        .select_from(UsulanNilai)
        .where(UsulanNilai.id_indikator == id_indikator, UsulanNilai.status == StatusVerifikasi.MENUNGGU)
    )
    return session.scalar(stmt) or 0


def diff_massal_menunggu(session: Session) -> list[str | None]:
    """`ringkasan_diff` setiap batch massal yang belum diputus.

    Isi berkasnya tidak difan-out ke tabel, jadi indikator yang disebut sebuah
    batch hanya bisa dibaca dari diff tersimpan ini.
    """
    stmt = select(UsulanMassal.ringkasan_diff).where(UsulanMassal.status == StatusVerifikasi.MENUNGGU)
    return list(session.scalars(stmt))
```

- [ ] **Step 4: Tambahkan aturan service**

Di `backend/app/services/indikator.py`, tambahkan `import json` di blok impor stdlib, lalu di atas `def hapus_indikator`:
```python
def _indikator_dalam_diff(ringkasan_diff: str | None) -> set[str]:
    try:
        diff = json.loads(ringkasan_diff or "{}")
    except ValueError:
        return set()
    return {
        baris["id"]
        for bagian in ("nilai_baru", "nilai_berubah", "ketersediaan_baru")
        for baris in diff.get(bagian, [])
    }


def periksa_antrean_penghapusan(session: Session, id_indikator: str) -> Penolakan | None:
    """Menghapus indikator ikut membuang usulannya; yang masih menunggu harus diputus dulu.

    Tanpa pagar ini usulan operator lenyap dari antrean verifikator tanpa
    keputusan, dan batch massal yang menyebut indikator itu tak bisa lagi
    disetujui.
    """
    menunggu = repo_tata_kelola.hitung_usulan_menunggu(session, id_indikator)
    menunggu += sum(id_indikator in _indikator_dalam_diff(diff) for diff in repo_tata_kelola.diff_massal_menunggu(session))
    if menunggu:
        return Penolakan(
            409,
            f"Masih ada {menunggu} usulan menunggu verifikasi untuk indikator ini; putuskan dulu sebelum menghapus",
        )
    return None
```

- [ ] **Step 5: Pasang di router**

Di `backend/app/routers/admin.py`, `hapus_indikator_admin`, sisipkan di antara pemeriksaan 404 dan `return`:
```python
    penolakan = svc_indikator.periksa_antrean_penghapusan(session, id_indikator)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
```

- [ ] **Step 6: Sesuaikan dua tes lama yang menghapus indikator ber-usulan menunggu**

Di `tests/api/test_admin_indikator.py`, pada `test_hapus_ikut_membuang_histori_nilainya` dan `test_hapus_ikut_membuang_usulan_terkait`: tambahkan fixture `auth_verifikator` ke parameter, lalu sisipkan tepat setelah `assert usulan.status_code == 200, usulan.text`:
```python
    # Sejak KB-17 hapus ditolak selama usulan masih menunggu; putuskan dulu.
    keputusan = client.post(
        f"/api/v1/admin/usulan/{usulan.json()['id']}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_verifikator,
    )
    assert keputusan.status_code == 200, keputusan.text
```
Pada `test_hapus_ikut_membuang_usulan_terkait`, pakai `data={"keputusan": "DITOLAK", "alasan": "uji hapus"}`.

- [ ] **Step 7: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario tests/api/test_admin_indikator.py tests/integrasi/test_service_indikator_admin.py tests/unit/test_arsitektur.py -q`
Expected: semua PASS. `ruff check backend tests && mypy backend src`.

- [ ] **Step 8: Commit** (bila diizinkan)

```bash
git add backend/app/repositories/tata_kelola.py backend/app/services/indikator.py backend/app/routers/admin.py tests/api/test_admin_indikator.py tests/skenario/test_admin_indikator.py
git commit -m "fix: tolak hapus indikator selama masih ada usulan menunggu"
```

### Task 10: P-4 — Periode basi saat verifikasi (KB-21)

**Files:**
- Modify: `backend/app/services/verifikasi.py` (impor + fungsi baru), `backend/app/routers/usulan.py:12,161-186`
- Test: `tests/skenario/test_admin_indikator.py`

**Interfaces:**
- Produces: `services.verifikasi.periksa_periode_saat_disetujui(indikator: Indikator, usulan: UsulanNilai) -> Penolakan | None`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di `tests/skenario/test_admin_indikator.py`:
```python
@pytest.mark.kasus("KB-21")
def test_periodisitas_berubah_sebelum_usulan_diputus(admin, operator, verifikator):
    usulan_id = harus(operator.kirim_usulan("ISV-002", tahun=2024, nilai="7.1", periode="2"), 200).json()["id"]
    harus(admin.perbarui_indikator("ISV-002", "Tingkat kemiskinan", periodisitas="TAHUNAN"), 200)

    respons = verifikator.putuskan(usulan_id, "DISETUJUI")
    assert respons.status_code == 409
    assert "Periodisitas" in respons.json()["detail"]

    harus(verifikator.putuskan(usulan_id, "DITOLAK", "periodisitas berubah"), 200)
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `python -m pytest tests/skenario/test_admin_indikator.py -k periodisitas -v`
Expected: FAIL (persetujuan menjawab 200).

- [ ] **Step 3: Tambahkan aturan service**

Di `backend/app/services/verifikasi.py`: ubah impor model menjadi `from ..models import KODE_PROVINSI, Indikator, JenisNilai, Peran, StatusVerifikasi, UsulanNilai`, tambahkan `from . import periode as svc_periode` di bawah `from . import bukti as svc_bukti`, lalu tambahkan di bawah `periksa_keputusan`:
```python
def periksa_periode_saat_disetujui(indikator: Indikator, usulan: UsulanNilai) -> Penolakan | None:
    """Periodisitas bisa diubah admin selama usulan menunggu; yang disetujui harus sah hari ini.

    Penolakan tetap selalu boleh — hanya persetujuan yang akan menulis baris
    berperiode tidak sah ke tabel fakta.
    """
    penolakan = svc_periode.periksa_periode_indikator(indikator, jenis=usulan.jenis, periode=usulan.periode)
    if penolakan is None:
        return None
    return Penolakan(
        409,
        "Periodisitas indikator berubah sejak usulan dikirim — tolak usulan ini dan minta operator "
        f"mengirim ulang ({penolakan.pesan})",
    )
```

- [ ] **Step 4: Pasang di router**

Di `backend/app/routers/usulan.py`: ubah `from ..models import Peran` menjadi `from ..models import Peran, StatusVerifikasi`, lalu di `verifikasi_usulan`, sisipkan tepat sebelum `svc_verifikasi.putuskan(...)`:
```python
    if keputusan == StatusVerifikasi.DISETUJUI:
        indikator = repo_indikator.ambil(session, usulan.id_indikator)
        if indikator is not None:
            penolakan = svc_verifikasi.periksa_periode_saat_disetujui(indikator, usulan)
            if penolakan:
                raise HTTPException(penolakan.kode, penolakan.pesan)
```

- [ ] **Step 5: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario tests/api/test_usulan_periode.py tests/integrasi/test_alur_verifikasi.py tests/unit/test_arsitektur.py -q`
Expected: semua PASS. `ruff check backend && mypy backend src`.

- [ ] **Step 6: Commit** (bila diizinkan)

```bash
git add backend/app/services/verifikasi.py backend/app/routers/usulan.py tests/skenario/test_admin_indikator.py
git commit -m "fix: tolak persetujuan usulan yang periodenya tidak lagi sah"
```

---

### Task 11: P-5 — Validasi angka usulan (KB-33, KB-34, KB-43)

**Files:**
- Modify: `backend/app/services/verifikasi.py` (impor `math`, konstanta, fungsi baru), `backend/app/routers/usulan.py` (`kirim_usulan`), `src/etl/transform/pemenuhan.py:32-42`
- Test: `tests/skenario/test_operator_usulan.py`, `tests/skenario/test_operator_massal.py`

**Interfaces:**
- Produces: `services.verifikasi.TAHUN_MINIMUM = 1900`, `TAHUN_MAKSIMUM = 2100`, `periksa_angka(*, nilai: float, tahun: int) -> Penolakan | None`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan di `tests/skenario/test_operator_usulan.py`:
```python
@pytest.mark.kasus("KB-33")
@pytest.mark.parametrize("nilai", ["nan", "inf", "-inf", "1e309"])
def test_nilai_tak_hingga_ditolak(operator, nilai):
    respons = operator.kirim_usulan(nilai=nilai)
    assert respons.status_code == 422
    assert "hingga" in respons.json()["detail"]


@pytest.mark.kasus("KB-34")
@pytest.mark.parametrize("tahun", ["0", "1899", "2101"])
def test_tahun_di_luar_pagar_kewajaran_ditolak(operator, tahun):
    respons = operator.kirim_usulan(tahun=tahun)
    assert respons.status_code == 422
    assert "Tahun" in respons.json()["detail"]


@pytest.mark.kasus("KB-34")
@pytest.mark.parametrize("tahun", ["1900", "2100"])
def test_tahun_di_tepi_pagar_diterima(operator, tahun):
    harus(operator.kirim_usulan(tahun=tahun), 200)
```

Tambahkan di `tests/skenario/test_operator_massal.py`:
```python
@pytest.mark.kasus("KB-43")
@pytest.mark.parametrize("sel", ["nan", "inf", "#DIV/0!"])
def test_sel_bukan_angka_hingga_ditolak(operator, sel):
    assert operator.unggah_massal(workbook_pemenuhan(BULUNGAN, nilai_2024=sel)).status_code == 422
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `python -m pytest tests/skenario -k "hingga or pagar or sel_bukan" -v`
Expected: `nan`/`inf`/`-inf`/`1e309` (usulan) dan `nan`/`inf` (massal) FAIL; tahun `0`/`1899`/`2101` FAIL; tepi `1900`/`2100` dan `#DIV/0!` sudah PASS.

- [ ] **Step 3: Tambahkan aturan service**

Di `backend/app/services/verifikasi.py`, tambahkan `import math` di blok impor stdlib, konstanta di bawah `KEPUTUSAN_SAH`:
```python
# Pagar kewajaran masukan form, bukan tata letak ETL: rentang tahun data tetap
# hanya di workbook.yaml. Tujuannya menolak salah ketik seperti 0 atau 20245.
TAHUN_MINIMUM = 1900
TAHUN_MAKSIMUM = 2100
```
dan fungsi di bawah `periksa_pengusulan`:
```python
def periksa_angka(*, nilai: float, tahun: int) -> Penolakan | None:
    """Form float menerima 'nan', 'inf', dan '1e309' (menjadi inf); tak satu pun angka indikator."""
    if not math.isfinite(nilai):
        return Penolakan(422, "Nilai harus berupa angka hingga")
    if not TAHUN_MINIMUM <= tahun <= TAHUN_MAKSIMUM:
        return Penolakan(422, f"Tahun harus di antara {TAHUN_MINIMUM} dan {TAHUN_MAKSIMUM}")
    return None
```

Di `backend/app/routers/usulan.py`, `kirim_usulan`, sisipkan tepat setelah blok `periksa_pengusulan` (sebelum `repo_indikator.ambil`):
```python
    penolakan = svc_verifikasi.periksa_angka(nilai=nilai, tahun=tahun)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
```

- [ ] **Step 4: Tolak sel tak hingga di parser pemenuhan**

Di `src/etl/transform/pemenuhan.py`, tambahkan `import math` di blok impor dan ganti `_angka` menjadi:
```python
def _angka(sel: Any, konteks: str) -> float:
    """Terima angka Excel, teks '2,44', dan ' 334,38 '; tolak selain itu keras.

    `float()` menerima teks 'nan', 'inf', dan '1e309'; tak satu pun angka
    indikator, jadi ditolak seperti teks sampah lainnya.
    """
    if isinstance(sel, bool):
        raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}")
    if isinstance(sel, int | float):
        hasil = float(sel)
    else:
        teks = str(sel).strip().replace(",", ".")
        try:
            hasil = float(teks)
        except ValueError as exc:
            raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}") from exc
    if not math.isfinite(hasil):
        raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}")
    return hasil
```

- [ ] **Step 5: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario tests/etl/test_pemenuhan_parser.py tests/api/test_usulan_massal.py tests/api/test_kontrak.py -q`
Expected: semua PASS. `ruff check backend src tests && mypy backend src`.

- [ ] **Step 6: Commit** (bila diizinkan)

```bash
git add backend/app/services/verifikasi.py backend/app/routers/usulan.py src/etl/transform/pemenuhan.py tests/skenario/test_operator_usulan.py tests/skenario/test_operator_massal.py
git commit -m "fix: tolak nilai tak hingga dan tahun di luar pagar kewajaran"
```

---

### Task 12: P-6 — Tolak dan gugurkan unggahan admin (KB-25, KB-26)

**Files:**
- Create: `backend/alembic/versions/0006_penolakan_unggahan.py`
- Modify: `backend/app/models/tata_kelola.py:117-130`, `backend/app/repositories/tata_kelola.py` (impor + dua fungsi), `backend/app/services/unggahan.py` (impor, `tolak`, akhir `terapkan`, `_baris_riwayat`), `backend/app/routers/unggahan.py` (impor `Form` + endpoint), `backend/app/schemas/unggahan.py:47-58`, `tests/skenario/aktor.py` (metode `tolak_unggahan`), `tests/integrasi/test_migrasi.py`
- Test: `tests/skenario/test_admin_unggahan.py`

**Interfaces:**
- Produces: `POST /api/v1/admin/unggah/{unggahan_id}/tolak` (form `alasan`) → `{"status": "DITOLAK"}`; `RiwayatUnggahan.alasan_penolakan: str | None`, `RiwayatUnggahan.ditolak_pada: datetime | None`; `repositories.tata_kelola.tolak_unggahan(unggahan, *, alasan: str, waktu) -> None`, `gugurkan_unggahan_lebih_lama(session, id_acuan: int, waktu) -> None`; `services.unggahan.tolak(session, unggahan, *, alasan: str | None, pengguna_id: int | None) -> Penolakan | None`; `Aktor.tolak_unggahan(unggahan_id: int, alasan: str) -> Response`

- [ ] **Step 1: Tambahkan metode Aktor dan tulis tes yang gagal**

Di `tests/skenario/aktor.py`, di bawah `setujui_unggahan`:
```python
    def tolak_unggahan(self, unggahan_id: int, alasan: str) -> Response:
        return self._post(f"/api/v1/admin/unggah/{unggahan_id}/tolak", data={"alasan": alasan})
```

Tambahkan di `tests/skenario/test_admin_unggahan.py` (impor tambahan: `from sqlalchemy import select`, `from backend.app.models import JenisNilai, NilaiIndikator`, `from .aktor import harus`, `from .benih import PROVINSI`, `from .berkas import workbook_master`):
```python
def _riwayat(admin) -> dict[int, dict]:
    return {baris["id"]: baris for baris in harus(admin.get("/api/v1/admin/unggah"), 200).json()["data"]}


@pytest.mark.kasus("KB-25")
def test_tolak_unggahan_tidak_mengubah_angka(dunia, admin):
    isi = workbook_master(nilai=[["ISV-001", "ISV", "Kelompok", "1", "Indikator ISV-001", "Realisasi", 2024, 999, None, None]])
    unggahan_id = harus(admin.unggah_admin(isi), 200).json()["id"]

    assert admin.tolak_unggahan(unggahan_id, "  ").status_code == 422
    harus(admin.tolak_unggahan(unggahan_id, "Berkas keliru"), 200)
    assert admin.setujui_unggahan(unggahan_id).status_code == 404
    assert admin.tolak_unggahan(unggahan_id, "lagi").status_code == 404

    baris = _riwayat(admin)[unggahan_id]
    assert baris["status"] == "DITOLAK"
    assert baris["alasan_penolakan"] == "Berkas keliru"
    assert baris["ditolak_pada"]
    with dunia.sesi() as sesi:
        nilai = sesi.scalars(
            select(NilaiIndikator.nilai).where(
                NilaiIndikator.id_indikator == "ISV-001",
                NilaiIndikator.wilayah_kode == PROVINSI,
                NilaiIndikator.tahun == 2024,
                NilaiIndikator.jenis == JenisNilai.REALISASI,
            )
        ).one()
    assert nilai == 101.0


@pytest.mark.kasus("KB-26")
def test_menyetujui_unggahan_baru_menggugurkan_yang_lebih_lama(admin):
    lama = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    baru = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    harus(admin.setujui_unggahan(baru), 200)

    assert admin.setujui_unggahan(lama).status_code == 404
    baris = _riwayat(admin)[lama]
    assert baris["status"] == "DITOLAK"
    assert baris["alasan_penolakan"] == f"Digantikan unggahan #{baru}"


@pytest.mark.kasus("KB-26")
def test_menyetujui_unggahan_lama_tidak_menggugurkan_yang_lebih_baru(admin):
    lama = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    baru = harus(admin.unggah_admin(workbook_master()), 200).json()["id"]
    harus(admin.setujui_unggahan(lama), 200)
    harus(admin.setujui_unggahan(baru), 200)
```

Tambahkan di `tests/integrasi/test_migrasi.py`:
```python
def test_unggahan_excel_punya_kolom_penolakan(engine_uji):
    kolom = {item["name"] for item in inspect(engine_uji).get_columns("unggahan_excel")}
    assert {"alasan_penolakan", "ditolak_pada"} <= kolom
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `python -m pytest tests/skenario/test_admin_unggahan.py tests/integrasi/test_migrasi.py -v`
Expected: tes KB-25 FAIL (tolak → 404/405), `test_menyetujui_unggahan_baru_menggugurkan_yang_lebih_lama` FAIL (unggahan lama masih bisa disetujui), kolom migrasi FAIL. `…lama_tidak_menggugurkan…` sudah PASS.

- [ ] **Step 3: Migrasi dan model**

`backend/alembic/versions/0006_penolakan_unggahan.py`:
```python
"""Penolakan unggahan Excel admin: alasan dan waktu penolakan.

Sebelumnya unggahan yang tidak jadi disetujui menggantung berstatus
MENUNGGU_PERSETUJUAN selamanya, dan unggahan lama bisa disetujui setelah yang
lebih baru. Kolom baru menampung alasan penolakan manual maupun
"Digantikan unggahan #N".

Revision ID: 0006_penolakan_unggahan
Revises: 0005_periodisitas_indikator
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0006_penolakan_unggahan"
down_revision = "0005_periodisitas_indikator"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("unggahan_excel") as batch:
        batch.add_column(sa.Column("alasan_penolakan", sa.Text(), nullable=True))
        batch.add_column(sa.Column("ditolak_pada", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("unggahan_excel") as batch:
        batch.drop_column("ditolak_pada")
        batch.drop_column("alasan_penolakan")
```

Di `backend/app/models/tata_kelola.py`, kelas `UnggahanExcel`, di bawah `disetujui_pada`:
```python
    alasan_penolakan: Mapped[str | None] = mapped_column(Text)
    ditolak_pada: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
```

- [ ] **Step 4: Repository**

Di `backend/app/repositories/tata_kelola.py`: tambahkan `StatusUnggahan` ke impor `from ..models import (...)`, lalu di bawah `ambil_unggahan_menunggu`:
```python
def tolak_unggahan(unggahan: UnggahanExcel, *, alasan: str, waktu: Any) -> None:
    unggahan.status = StatusUnggahan.DITOLAK
    unggahan.alasan_penolakan = alasan
    unggahan.ditolak_pada = waktu


def gugurkan_unggahan_lebih_lama(session: Session, id_acuan: int, waktu: Any) -> None:
    """Unggahan menunggu yang lebih lama dari unggahan yang baru disetujui.

    Menyetujuinya belakangan akan menimpa angka yang lebih baru dengan berkas
    yang lebih tua, jadi statusnya diputus di transaksi persetujuan yang sama.
    """
    session.execute(
        update(UnggahanExcel)
        .where(UnggahanExcel.status == StatusUnggahan.MENUNGGU_PERSETUJUAN, UnggahanExcel.id < id_acuan)
        .values(status=StatusUnggahan.DITOLAK, alasan_penolakan=f"Digantikan unggahan #{id_acuan}", ditolak_pada=waktu)
    )
```

- [ ] **Step 5: Service**

Di `backend/app/services/unggahan.py`: tambahkan `from . import Penolakan` di bawah impor repository. Tambahkan di atas `def _baris_riwayat`:
```python
def tolak(session: Session, unggahan: Any, *, alasan: str | None, pengguna_id: int | None) -> Penolakan | None:
    """Tutup unggahan yang tidak jadi dimuat; tanpa ini ia menggantung selamanya."""
    alasan_bersih = (alasan or "").strip()
    if not alasan_bersih:
        return Penolakan(422, "Alasan penolakan wajib diisi")
    repo_tata_kelola.tolak_unggahan(unggahan, alasan=alasan_bersih, waktu=datetime.now(UTC))
    repo_tata_kelola.catat_aktivitas(
        session,
        pengguna_id=pengguna_id,
        aksi="unggahan_ditolak",
        objek_tipe="unggahan_excel",
        objek_id=str(unggahan.id),
        detail={"alasan": alasan_bersih},
    )
    session.commit()
    return None
```
Di akhir `terapkan`, ganti
```python
    unggahan.status = StatusUnggahan.DISETUJUI
    unggahan.disetujui_pada = datetime.now(UTC)
    return hasil["nilai_indikator"]
```
menjadi
```python
    unggahan.status = StatusUnggahan.DISETUJUI
    unggahan.disetujui_pada = datetime.now(UTC)
    repo_tata_kelola.gugurkan_unggahan_lebih_lama(session, unggahan.id, unggahan.disetujui_pada)
    return hasil["nilai_indikator"]
```
Di `_baris_riwayat`, tambahkan dua kunci di dict yang dikembalikan (setelah `"oleh": username,`):
```python
        "alasan_penolakan": baris.alasan_penolakan,
        "ditolak_pada": baris.ditolak_pada,
```

- [ ] **Step 6: Skema dan router**

Di `backend/app/schemas/unggahan.py`, kelas `RiwayatUnggahan`, di bawah `oleh`:
```python
    alasan_penolakan: str | None = None
    ditolak_pada: datetime | None = None
```

Di `backend/app/routers/unggahan.py`: ubah impor menjadi `from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile`, lalu tambahkan di bawah `setujui_unggahan`:
```python
@router.post("/admin/unggah/{unggahan_id}/tolak", response_model=StatusResponse)
def tolak_unggahan(
    unggahan_id: int,
    alasan: str | None = Form(None),
    admin: ProfilPengguna = Depends(hanya_admin),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    unggahan = repo_tata_kelola.ambil_unggahan_menunggu(session, unggahan_id)
    if unggahan is None:
        raise HTTPException(404, "Unggahan tidak ditemukan")
    penolakan = svc.tolak(session, unggahan, alasan=alasan, pengguna_id=admin.id)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
    return {"status": "DITOLAK"}
```

- [ ] **Step 7: Jalankan dan pastikan lulus**

Run: `python -m pytest tests/skenario tests/api/test_unggahan.py tests/api/test_kontrak_openapi.py tests/integrasi/test_migrasi.py tests/unit/test_arsitektur.py -q`
Expected: semua PASS (termasuk `test_model_dan_migrasi_tidak_menyimpang`). Bila salah satu tes di `tests/api/test_unggahan.py` gagal karena unggahan lamanya kini tergugurkan: berhenti dan laporkan.

- [ ] **Step 8: Uji naik-turun migrasi di SQLite lokal**

Run:
```bash
export SEBATIK_DATABASE_URL="sqlite:///$PWD/tmp/migrasi-0006.db"
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini downgrade -1
python -m alembic -c backend/alembic.ini upgrade head
rm -f tmp/migrasi-0006.db; unset SEBATIK_DATABASE_URL
```
Expected: ketiganya sukses tanpa galat.

- [ ] **Step 9: Commit** (bila diizinkan)

```bash
git add backend/alembic/versions/0006_penolakan_unggahan.py backend/app/models/tata_kelola.py backend/app/repositories/tata_kelola.py backend/app/services/unggahan.py backend/app/routers/unggahan.py backend/app/schemas/unggahan.py tests/skenario/aktor.py tests/skenario/test_admin_unggahan.py tests/integrasi/test_migrasi.py
git commit -m "feat: admin dapat menolak unggahan Excel; unggahan lama gugur saat yang baru disetujui"
```

### Task 13: Penegak katalog lengkap

**Files:**
- Modify: `tests/unit/test_katalog_kasus.py`

**Interfaces:**
- Consumes: `_id_katalog()`, `_id_penanda()` dari Task 3.

- [ ] **Step 1: Tambahkan tes kelengkapan**

Di akhir `tests/unit/test_katalog_kasus.py`:
```python
def test_setiap_kasus_katalog_punya_tes():
    tanpa_tes = sorted(_id_katalog() - set(_id_penanda()))
    assert not tanpa_tes, f"kasus katalog tanpa tes ber-penanda: {tanpa_tes}"
```

- [ ] **Step 2: Jalankan**

Run: `python -m pytest tests/unit/test_katalog_kasus.py -v`
Expected: 3 PASS. Bila ada ID tanpa tes, tugas sebelumnya belum lengkap — kembali ke tugas yang memuat ID itu.

- [ ] **Step 3: Jalankan gerbang backend penuh**

Run:
```bash
python -m pytest --cov=backend/app --cov=src --cov-fail-under=80 -q
ruff check . ; ruff format --check . ; mypy backend src
```
Expected: semua hijau; jumlah tes naik dari baseline Task 1; tidak ada skip baru selain yang sudah ada di baseline. Bila `ruff format --check` gagal pada berkas baru, jalankan `ruff format <berkas>` lalu ulangi.

- [ ] **Step 4: Commit** (bila diizinkan)

```bash
git add tests/unit/test_katalog_kasus.py
git commit -m "test: tegakkan setiap kasus katalog punya tes"
```

---

### Task 14: Frontend — tolak unggahan, panel massal operator provinsi, penanda `data-uji`

**Files:**
- Modify: `frontend/src/api/endpoints.js:72-76`, `frontend/src/components/admin/UnggahExcelPanel.jsx`, `frontend/src/components/admin/ImportMassal.jsx`, `frontend/src/components/admin/SubmissionTable.jsx`, `frontend/src/pages/AdminPage.jsx`
- Test: `frontend/src/components/admin/UnggahExcelPanel.test.jsx`, `frontend/src/components/admin/ImportMassal.test.jsx`

**Interfaces:**
- Consumes: `POST /api/v1/admin/unggah/{id}/tolak` dan field riwayat `alasan_penolakan` (Task 12); 422 massal untuk wilayah `65` (Task 7).
- Produces (`data-uji` untuk Task 16): `form-masuk`, `form-ganti-sandi`, `pesan`, `form-akun`, `akun-<username>`, `form-usulan`, `usulan-<id>`, `status-usulan`, `setujui-usulan`, `tolak-usulan`, `batch-<id>`, `lihat-batch`, `tombol-batal`, `status-unggahan-<id>`, `massal-khusus-kabkota`; `endpoints.tolakUnggahan(id, alasan)`.

- [ ] **Step 1: Tulis tes Vitest yang gagal**

Di `frontend/src/components/admin/UnggahExcelPanel.test.jsx`, tambahkan di dalam `describe('UnggahExcelPanel', ...)`:
```js
  it('Batal menolak unggahan di server lalu memuat ulang riwayat', async () => {
    const riwayat = vi.spyOn(endpoints, 'riwayatUnggahan').mockResolvedValue({data: []})
    vi.spyOn(endpoints, 'pratinjauUnggahan').mockResolvedValue({id: 7, diff: DIFF})
    const tolak = vi.spyOn(endpoints, 'tolakUnggahan').mockResolvedValue({status: 'DITOLAK'})
    render(<UnggahExcelPanel onNotify={() => {}} />)
    await act(async () => {})

    pasangBerkas(wadah.querySelector('[data-uji="input-berkas"]'))
    await act(async () => kirimForm(wadah.querySelector('[data-uji="form-unggah"]')))
    await act(async () => wadah.querySelector('[data-uji="tombol-batal"]').click())

    expect(tolak).toHaveBeenCalledWith(7, 'Dibatalkan admin saat pratinjau')
    expect(riwayat).toHaveBeenCalledTimes(2)
    expect(wadah.querySelector('[data-uji="pratinjau"]')).toBeNull()
  })

  it('menampilkan unggahan ditolak beserta alasannya', async () => {
    vi.spyOn(endpoints, 'riwayatUnggahan').mockResolvedValue({
      data: [
        {
          id: 4,
          nama_file_asli: 'lama.xlsx',
          status: 'DITOLAK',
          diunggah_pada: '2026-09-13T02:15:00Z',
          diterapkan_pada: null,
          nilai_dimuat: null,
          nilai_dilindungi: null,
          oleh: 'admin',
          alasan_penolakan: 'Digantikan unggahan #9',
          ditolak_pada: '2026-09-13T03:00:00Z',
        },
      ],
    })
    render(<UnggahExcelPanel onNotify={() => {}} />)
    await act(async () => {})
    const sel = wadah.querySelector('[data-uji="status-unggahan-4"]')
    expect(sel.textContent).toContain('ditolak — Digantikan unggahan #9')
    expect(wadah.textContent).not.toContain('belum diterapkan')
  })
```

Di `frontend/src/components/admin/ImportMassal.test.jsx`, tambahkan di dalam `describe` utama berkas itu:
```js
  it('operator provinsi tidak mendapat form unggah dan diberi arahan', async () => {
    vi.spyOn(endpoints, 'daftarUsulanMassal').mockResolvedValue({data: []})
    render(<ImportMassal me={{peran: 'OPERATOR', wilayah_kode: '65'}} onNotify={() => {}} />)
    await act(async () => {})
    expect(wadah.querySelector('[data-uji="form-massal"]')).toBeNull()
    expect(wadah.querySelector('[data-uji="tombol-template"]')).toBeNull()
    expect(wadah.querySelector('[data-uji="massal-khusus-kabkota"]')).toBeTruthy()
  })
```

- [ ] **Step 2: Jalankan dan pastikan gagal**

Run: `cd frontend && pnpm test -- UnggahExcelPanel ImportMassal; cd ..`
Expected: tiga tes baru FAIL (`tolakUnggahan` belum ada, `tombol-batal`/`status-unggahan-4`/`massal-khusus-kabkota` tidak ditemukan).

- [ ] **Step 3: Endpoint**

Di `frontend/src/api/endpoints.js`, di bawah `setujuiUnggahan`:
```js
export const tolakUnggahan = (id, alasan) => {
  const form = new FormData()
  form.set('alasan', alasan)
  return request(`${V1}/admin/unggah/${id}/tolak`, {method: 'POST', body: form, ...wajib})
}
```

- [ ] **Step 4: UnggahExcelPanel**

Di `frontend/src/components/admin/UnggahExcelPanel.jsx`:
- ubah impor menjadi `import {pratinjauUnggahan, riwayatUnggahan, setujuiUnggahan, tolakUnggahan} from '../../api/endpoints'`;
- tambahkan di bawah `const BATAS_BARIS = 200`:
```js
/* Pratinjau sudah tercatat di server sebagai unggahan menunggu. Batal tanpa
   menolaknya di server meninggalkan unggahan yang menggantung selamanya. */
const ALASAN_BATAL = 'Dibatalkan admin saat pratinjau'
```
- ganti fungsi `batal` menjadi:
```js
  const batal = async () => {
    const id = pratinjau?.id
    setPratinjau(null)
    if (inputRef.current) inputRef.current.value = ''
    if (!id) return
    try {
      await tolakUnggahan(id, ALASAN_BATAL)
      muatRiwayat()
    } catch (error) {
      lapor(pesanGalatUnggah(error, 'Pembatalan unggahan gagal dicatat'), 'warning')
    }
  }
```
- tombol Batal menjadi `<button type="button" data-uji="tombol-batal" onClick={batal} disabled={sibuk}>`;
- ganti sel kolom "Perubahan diterapkan" di tabel riwayat menjadi:
```jsx
                  <td data-uji={`status-unggahan-${item.id}`}>
                    {item.status === 'DITOLAK' ? (
                      <span className="unggah-belum">ditolak — {item.alasan_penolakan}</span>
                    ) : item.diterapkan_pada ? (
                      waktuTeks(item.diterapkan_pada)
                    ) : (
                      <span className="unggah-belum">belum diterapkan</span>
                    )}
                  </td>
```

- [ ] **Step 5: ImportMassal**

Di `frontend/src/components/admin/ImportMassal.jsx`:
- tambahkan di bawah `const BATAS_BARIS = 100`:
```js
/* Pemenuhan Data adalah berkas kab/kota. Operator provinsi mengirim angkanya
   lewat input satuan supaya tetap tercatat sebagai usulan terverifikasi. */
const KODE_PROVINSI = '65'
```
- ganti `const bolehUnggah = peran === 'OPERATOR'` menjadi:
```js
  const operatorProvinsi = peran === 'OPERATOR' && me?.wilayah_kode === KODE_PROVINSI
  const bolehUnggah = peran === 'OPERATOR' && !operatorProvinsi
```
- tambahkan tepat sebelum `{bolehUnggah && (`:
```jsx
      {operatorProvinsi && (
        <p className="form-hint" data-uji="massal-khusus-kabkota">
          Import massal khusus kabupaten/kota. Angka provinsi dikirim lewat Input satuan agar tetap tercatat
          sebagai usulan terverifikasi.
        </p>
      )}
```
- baris tabel riwayat: `<tr key={baris.id} data-uji={`batch-${baris.id}`}>`; tombol "Lihat pratinjau": `<button type="button" data-uji="lihat-batch" onClick={() => bukaDetail(baris)}>`.

- [ ] **Step 6: Penanda `data-uji` tanpa perubahan perilaku**

`frontend/src/components/admin/SubmissionTable.jsx`:
- `<tr key={row.id} data-uji={`usulan-${row.id}`}>`
- span status: `<span data-uji="status-usulan" className={`submission-status ${row.status.toLowerCase()}`}>`
- tombol: `<button className="approve" data-uji="setujui-usulan" ...>` dan `<button className="reject" data-uji="tolak-usulan" ...>`

`frontend/src/pages/AdminPage.jsx`:
- form login (baris 126): `<form className="panel role-login" data-uji="form-masuk" onSubmit={login}>`; pesan galatnya (baris 134): `<p className="form-error" role="alert" data-uji="pesan">`
- form ganti sandi (baris 252): `<form className="panel role-login" data-uji="form-ganti-sandi" onSubmit={changeOwnPassword}>`
- kedua `<div className={`notice ${messageTone}`}>` (baris 258 dan 294): tambahkan `data-uji="pesan"`
- form akun (baris 317): `<Reveal as="form" className="panel role-form" data-uji="form-akun" onSubmit={createAccount}>`
- baris akun (baris 358): `<tr key={user.id} data-uji={`akun-${user.username}`}>`
- form usulan (baris 381): `<Reveal as="form" className="panel role-form" data-uji="form-usulan" onSubmit={submitValue}>`

`Reveal` meneruskan `...rest` ke elemennya (`frontend/src/ui.jsx:57`), jadi atribut sampai ke DOM.

- [ ] **Step 7: Jalankan gerbang frontend**

Run: `cd frontend && pnpm lint && pnpm test && pnpm build; cd ..`
Expected: semua hijau; jumlah tes Vitest = baseline + 3.

- [ ] **Step 8: Commit** (bila diizinkan)

```bash
git add frontend/src/api/endpoints.js frontend/src/components/admin/UnggahExcelPanel.jsx frontend/src/components/admin/UnggahExcelPanel.test.jsx frontend/src/components/admin/ImportMassal.jsx frontend/src/components/admin/ImportMassal.test.jsx frontend/src/components/admin/SubmissionTable.jsx frontend/src/pages/AdminPage.jsx
git commit -m "feat: batal pratinjau menolak unggahan, panel massal operator provinsi, penanda data-uji"
```

### Task 15: Harness E2E lokal dan runbook

Hanya dikerjakan bila spike Task 1 berhasil. Tes E2E tidak pernah jalan di CI: tanpa `SEBATIK_E2E_CDP`, seluruh folder diabaikan saat koleksi.

**Files:**
- Create: `requirements-e2e.txt`, `tests/e2e/__init__.py`, `tests/e2e/conftest.py`, `tests/e2e/langkah.py`, `docs/pengujian/e2e-lokal.md`

**Interfaces:**
- Consumes: `skenario.dunia.bangun_templat`, `dunia_segar`, `Dunia`; `skenario.benih.SANDI`.
- Produces: fixture `server` (`.url: str`, `.dunia: Dunia`), `browser`, `halaman` (Page pertama), `halaman_lain()` (pabrik Page di context terpisah); `langkah.masuk_ui(page, username, sandi)`, `langkah.pilih_opsi(page, label_aria, teks)`, `langkah.id_dari(teks) -> int`.

- [ ] **Step 1: Dependensi**

`requirements-e2e.txt`:
```text
# Uji E2E lokal (docs/pengujian/e2e-lokal.md). Hanya dipakai lewat CDP ke Chrome
# yang sudah terbuka: JANGAN jalankan `playwright install`.
-r requirements-dev.txt
playwright==1.62.0
```

- [ ] **Step 2: Paket dan langkah UI**

`tests/e2e/__init__.py`:
```python
"""Uji E2E lokal lewat CDP; lihat docs/pengujian/e2e-lokal.md."""
```

`tests/e2e/langkah.py`:
```python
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
```

- [ ] **Step 3: Harness**

`tests/e2e/conftest.py` — pakai bentuk alamat yang terbukti di Task 1 Step 7 (kode di bawah memakai ws dari `DevToolsActivePort`; bila spike hanya berhasil dengan `http://127.0.0.1:{port}`, ganti baris `return` di `alamat_cdp`):
```python
"""Harness E2E lokal: server uji di thread + Chrome pengguna lewat CDP.

Tidak pernah menjalankan engine browser sendiri (Mac 8 GB): Playwright hanya
menempel ke Chrome yang sudah terbuka, membuka context terpisah per tes, lalu
memutus koneksinya. `browser.close()` sengaja tidak pernah dipanggil.
"""

from __future__ import annotations

import os
import socket
import threading
import time
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
import pytest

from skenario.dunia import REPO_ROOT, Dunia, bangun_templat, dunia_segar

ALAMAT_CDP = os.environ.get("SEBATIK_E2E_CDP", "").strip()
if not ALAMAT_CDP:
    # CI tidak pernah mengisi variabel ini; tanpa browser, folder ini tidak dikoleksi.
    collect_ignore_glob = ["test_*.py"]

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


@pytest.fixture
def server(templat_db: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Server]:
    import uvicorn

    if not (REPO_ROOT / "frontend" / "dist" / "index.html").exists():
        pytest.fail("frontend/dist belum ada: jalankan `cd frontend && pnpm build` dulu")
    with dunia_segar(templat_db, tmp_path, monkeypatch) as dunia:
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
            yield Server(url=url, dunia=dunia)
        finally:
            server_uji.should_exit = True
            thread.join(timeout=10)


@pytest.fixture(scope="session")
def browser() -> Iterator[Any]:
    sync_api = pytest.importorskip("playwright.sync_api")
    pw = sync_api.sync_playwright().start()
    try:
        yield pw.chromium.connect_over_cdp(alamat_cdp(ALAMAT_CDP))
    finally:
        # Memutus koneksi Playwright saja; Chrome pengguna tetap terbuka.
        pw.stop()


@pytest.fixture
def halaman_lain(browser: Any, server: Server, request: pytest.FixtureRequest) -> Iterator[Callable[[], Any]]:
    """Pabrik Page, masing-masing di context sendiri (cookie & localStorage terpisah)."""
    dibuka: list[Any] = []

    def buka() -> Any:
        konteks = browser.new_context(base_url=server.url)
        konteks.tracing.start(screenshots=True, snapshots=True)
        page = konteks.new_page()
        page.set_default_timeout(10_000)
        dibuka.append((konteks, page))
        return page

    yield buka

    laporan = getattr(request.node, "rep_call", None)
    gagal = laporan is not None and laporan.failed
    for nomor, (konteks, page) in enumerate(dibuka):
        if gagal:
            folder = FOLDER_GAGAL / request.node.name
            folder.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(folder / f"layar-{nomor}.png"), full_page=True)
            konteks.tracing.stop(path=str(folder / f"trace-{nomor}.zip"))
        else:
            konteks.tracing.stop()
        konteks.close()


@pytest.fixture
def halaman(halaman_lain: Callable[[], Any]) -> Any:
    return halaman_lain()
```

- [ ] **Step 4: Pastikan CI tetap tidak menyentuh E2E**

Run: `env -u SEBATIK_E2E_CDP python -m pytest tests/e2e -q`
Expected: `no tests ran` (folder diabaikan), exit code 5 — itu benar. Lalu `python -m pytest -q` penuh tetap hijau. `ruff check tests/e2e && ruff format --check tests/e2e`.

- [ ] **Step 5: Runbook**

`docs/pengujian/e2e-lokal.md`:
```markdown
# Uji E2E Lokal

E2E menyetir Chrome yang **sudah terbuka** lewat CDP; tidak ada engine browser
kedua (Mac 8 GB). Tidak dijalankan CI. Setiap tes mendapat server uji dan basis
data segarnya sendiri, serta context browser terpisah (cookie dan localStorage
tidak menyentuh profil Anda).

1. `pip install -r requirements-e2e.txt` — **jangan** jalankan `playwright install`.
2. `cd frontend && pnpm build && cd ..` — server uji menyajikan `frontend/dist`.
3. Di Chrome buka `chrome://inspect/#remote-debugging`, nyalakan sakelarnya.
   Setujui dialog izin saat tes mulai menempel.
4. `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`
   (atau isi `SEBATIK_E2E_CDP` dengan alamat CDP langsung).
5. **Matikan kembali sakelarnya.** Selama menyala, proses lokal mana pun dapat
   mengendalikan Chrome Anda sepenuhnya.

Tes yang gagal menyimpan tangkapan layar dan trace ke `tmp/e2e/<nama-tes>/`;
buka trace dengan `python -m playwright show-trace <berkas.zip>`.
```

- [ ] **Step 6: Commit** (bila diizinkan)

```bash
git add requirements-e2e.txt tests/e2e/__init__.py tests/e2e/conftest.py tests/e2e/langkah.py docs/pengujian/e2e-lokal.md
git commit -m "test: harness E2E lokal lewat CDP ke Chrome yang sudah terbuka"
```

---

### Task 16: Enam skenario E2E

**Files:**
- Create: `tests/e2e/test_e2e_admin.py`, `tests/e2e/test_e2e_operator.py`

**Interfaces:**
- Consumes: fixture `server`, `halaman`, `halaman_lain`; `langkah.*`; `skenario.aktor.harus`; `skenario.benih`; `skenario.berkas`; `data-uji` dari Task 14.

- [ ] **Step 1: Skenario admin**

`tests/e2e/test_e2e_admin.py`:
```python
"""E2E peran admin: akun, unggahan Excel, dan hapus indikator."""

from __future__ import annotations

import pytest
from playwright.sync_api import expect

from skenario.aktor import harus
from skenario.benih import SANDI, SANDI_AWAL
from skenario.berkas import workbook_master

from .langkah import masuk_ui, pilih_opsi

pytestmark = pytest.mark.e2e


@pytest.mark.kasus("KB-01")
def test_admin_membuat_operator_kabupaten_lewat_form(halaman):
    masuk_ui(halaman, "admin", SANDI)
    form = halaman.locator('[data-uji="form-akun"]')
    form.locator('input[name="username"]').fill("operator.e2e")
    form.locator('input[name="nama"]').fill("Operator E2E")
    form.locator('input[name="password"]').fill(SANDI_AWAL)
    form.locator('select[name="peran"]').select_option("OPERATOR")
    pilih_opsi(halaman, "Wilayah operator", "Bulungan")
    form.get_by_role("button", name="Buat akun").click()

    expect(halaman.locator('[data-uji="pesan"]')).to_contain_text("Akun operator.e2e dibuat")
    expect(halaman.locator('[data-uji="akun-operator.e2e"]')).to_be_visible()


@pytest.mark.kasus("KB-25")
def test_batal_pratinjau_menolak_unggahan(halaman, tmp_path):
    master = tmp_path / "master.xlsx"
    master.write_bytes(workbook_master())
    masuk_ui(halaman, "admin", SANDI)
    halaman.locator('[data-uji="input-berkas"]').set_input_files(str(master))
    halaman.locator('[data-uji="tombol-pratinjau"]').click()
    expect(halaman.locator('[data-uji="pratinjau"]')).to_be_visible()

    halaman.locator('[data-uji="tombol-batal"]').click()
    expect(halaman.locator('[data-uji^="status-unggahan-"]').first).to_contain_text(
        "ditolak — Dibatalkan admin saat pratinjau"
    )


@pytest.mark.kasus("KB-17")
def test_hapus_indikator_dengan_antrean_ditolak_dengan_pesan(halaman, server):
    operator = server.dunia.aktor("operator.6501")
    harus(operator.kirim_usulan("ISV-003"), 200)

    masuk_ui(halaman, "admin", SANDI)
    halaman.locator('[data-uji="hapus-ISV-003"]').click()
    halaman.get_by_role("button", name="Ya, hapus").click()

    expect(halaman.get_by_text("Masih ada 1 usulan menunggu")).to_be_visible()
    expect(halaman.locator('[data-uji="hapus-ISV-003"]')).to_be_visible()
```

- [ ] **Step 2: Skenario operator**

`tests/e2e/test_e2e_operator.py`:
```python
"""E2E peran operator: login pertama, usulan tunggal, dan usulan massal."""

from __future__ import annotations

import pytest
from playwright.sync_api import expect

from skenario.aktor import harus
from skenario.benih import BULUNGAN, SANDI, SANDI_AWAL
from skenario.berkas import PDF_MINI, workbook_pemenuhan

from .langkah import id_dari, masuk_ui, pilih_opsi

pytestmark = pytest.mark.e2e


def _ganti_sandi(halaman, lama: str, baru: str) -> None:
    form = halaman.locator('[data-uji="form-ganti-sandi"]')
    form.locator('input[name="password_lama"]').fill(lama)
    form.locator('input[name="password_baru"]').fill(baru)
    form.locator('input[name="password_ulang"]').fill(baru)
    form.get_by_role("button", name="Simpan kata sandi").click()


@pytest.mark.kasus("KB-10", "KB-11")
def test_login_pertama_wajib_ganti_sandi_yang_berbeda(halaman, server):
    harus(server.dunia.aktor("admin").buat_akun("operator.pertama", "OPERATOR", BULUNGAN), 200)

    masuk_ui(halaman, "operator.pertama", SANDI_AWAL)
    expect(halaman.locator('[data-uji="form-ganti-sandi"]')).to_be_visible()

    _ganti_sandi(halaman, SANDI_AWAL, SANDI_AWAL)
    expect(halaman.locator('[data-uji="pesan"]')).to_contain_text("berbeda")

    _ganti_sandi(halaman, SANDI_AWAL, "Sandi-Operator-Pertama-2026!")
    expect(halaman.locator('[data-uji="form-usulan"]')).to_be_visible()


@pytest.mark.kasus("KB-48")
def test_usulan_operator_disetujui_verifikator_sampai_angka_publik(halaman, halaman_lain, tmp_path):
    bukti = tmp_path / "bukti.pdf"
    bukti.write_bytes(PDF_MINI)

    masuk_ui(halaman, "operator.6501", SANDI)
    form = halaman.locator('[data-uji="form-usulan"]')
    pilih_opsi(halaman, "Indikator yang dikirim", "PDRB per Kapita")
    form.locator('input[name="tahun"]').fill("2025")
    form.locator('input[name="nilai"]').fill("123.45")
    form.locator('input[name="sumber"]').fill("BRS Bulungan")
    form.locator('input[name="bukti"]').set_input_files(str(bukti))
    form.get_by_role("button", name="Kirim untuk disetujui").click()
    pesan = halaman.locator('[data-uji="pesan"]')
    expect(pesan).to_contain_text("dikirim untuk verifikasi")
    usulan_id = id_dari(pesan.inner_text())

    verifikator = halaman_lain()
    masuk_ui(verifikator, "verifikator.65", SANDI)
    verifikator.locator(f'[data-uji="usulan-{usulan_id}"] [data-uji="setujui-usulan"]').click()
    expect(verifikator.locator('[data-uji="pesan"]')).to_contain_text("Usulan disetujui")

    halaman.reload()
    expect(halaman.locator(f'[data-uji="usulan-{usulan_id}"] [data-uji="status-usulan"]')).to_contain_text("DISETUJUI")
    publik = halaman.evaluate(
        "async () => (await fetch('/api/v1/capaian-explorer/ISV-001?wilayah_kode=6501&tahun=2025')).json()"
    )
    assert publik["nilai_tahun"] == 123.45


@pytest.mark.kasus("KB-49")
def test_batch_massal_ditolak_terlihat_operator_beserta_alasan(halaman, halaman_lain, tmp_path):
    berkas = tmp_path / "pemenuhan.xlsx"
    berkas.write_bytes(workbook_pemenuhan(BULUNGAN))
    bukti = tmp_path / "bukti.pdf"
    bukti.write_bytes(PDF_MINI)

    masuk_ui(halaman, "operator.6501", SANDI)
    halaman.locator('[data-uji="input-berkas-massal"]').set_input_files(str(berkas))
    halaman.locator('[data-uji="input-bukti-massal"]').set_input_files(str(bukti))
    halaman.locator('[data-uji="tombol-kirim-massal"]').click()
    kabar = halaman.locator('[data-uji="kabar-massal"]')
    expect(kabar).to_contain_text("menunggu verifikasi")
    batch_id = id_dari(kabar.inner_text())

    verifikator = halaman_lain()
    masuk_ui(verifikator, "verifikator.65", SANDI)
    verifikator.locator(f'[data-uji="batch-{batch_id}"] [data-uji="lihat-batch"]').click()
    verifikator.once("dialog", lambda dialog: dialog.accept("Angka belum final"))
    verifikator.locator('[data-uji="tombol-tolak-massal"]').click()
    expect(verifikator.locator('[data-uji="kabar-massal"]')).to_contain_text("ditolak")

    halaman.reload()
    baris = halaman.locator(f'[data-uji="batch-{batch_id}"]')
    expect(baris).to_contain_text("DITOLAK")
    expect(baris).to_contain_text("Alasan: Angka belum final")
```

- [ ] **Step 3: Jalankan di Mac**

Ikuti `docs/pengujian/e2e-lokal.md` langkah 1–3, lalu:
Run: `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`
Expected: 6 PASS. Salin keluaran lengkapnya ke laporan akhir. Bila ada FAIL, buka `tmp/e2e/<nama-tes>/` dan perbaiki **selektor/langkah tes**; bila penyebabnya perilaku aplikasi, berhenti dan laporkan. Setelah selesai, minta pemilik mematikan sakelar remote debugging.

- [ ] **Step 4: Pastikan katalog tetap cocok dan CI tidak terpengaruh**

Run: `python -m pytest tests/unit/test_katalog_kasus.py -q && env -u SEBATIK_E2E_CDP python -m pytest -q`
Expected: semua PASS (E2E tidak dikoleksi tanpa CDP; penanda di tes E2E semuanya ada di katalog).

- [ ] **Step 5: Commit** (bila diizinkan)

```bash
git add tests/e2e/test_e2e_admin.py tests/e2e/test_e2e_operator.py
git commit -m "test: enam skenario E2E admin dan operator"
```

### Task 17: Dokumen dan verifikasi akhir (P-7)

**Files:**
- Modify: `AGENTS.md` (§Struktur direktori baris `tests/`, §Alur data & tata kelola, §Pengujian), `docs/refactoring/testing-ci.md` (§3.1)

- [ ] **Step 1: Luruskan aturan operator**

Di `AGENTS.md` §Alur data & tata kelola, ganti
```markdown
- Operator hanya mengirim nilai **realisasi** untuk wilayahnya dan wajib mengunggah bukti dukung.
```
menjadi
```markdown
- Operator mengirim nilai **realisasi dan target** untuk wilayahnya (spec 2026-09-02) dan wajib mengunggah bukti dukung. Usulan massal (Pemenuhan Data) khusus kabupaten/kota; operator provinsi mengirim lewat usulan tunggal.
```

Di `docs/refactoring/testing-ci.md` §3.1, ganti `(operator hanya realisasi,` menjadi `(operator mengirim realisasi dan target untuk wilayahnya,`.

- [ ] **Step 2: Catat mekanisme uji di AGENTS.md**

Di §Struktur direktori, baris `tests/`, tambahkan `skenario/` (alur operasional Admin/Operator, DB segar per tes) dan `e2e/` (browser lokal via CDP, tidak di CI) ke daftar subfolder.

Di §Pengujian, ganti angka pada butir Backend dengan hasil nyata dari Step 3 di bawah, lalu tambahkan butir:
```markdown
- Skenario operasional Admin dan Operator ada di `tests/skenario/` (setiap tes memakai salinan basis data sendiri; tulis alur lewat `Aktor`). Kasus batas resmi ada di `docs/pengujian/katalog-kasus-batas.md`; tes pembuktinya ditandai `@pytest.mark.kasus("KB-nn")` dan `tests/unit/test_katalog_kasus.py` memastikan keduanya cocok dua arah — kasus baru wajib masuk katalog sekaligus tesnya.
- E2E browser (`tests/e2e/`) hanya dijalankan manual di mesin pengembang lewat CDP ke Chrome yang sudah terbuka; lihat `docs/pengujian/e2e-lokal.md`. CI tidak menjalankannya.
```

- [ ] **Step 3: Verifikasi akhir**

Run:
```bash
python -m pytest --cov=backend/app --cov=src --cov-fail-under=80 -q
ruff check . ; ruff format --check . ; mypy backend src
cd frontend && pnpm lint && pnpm test && pnpm build && cd ..
git status --short
```
Expected: semua hijau; catat jumlah tes dan cakupan untuk butir Backend di §Pengujian. `git status` hanya menunjukkan berkas pekerjaan ini plus perubahan lama yang memang tidak disentuh (`ci.yml`, `config.py`, `.python-version`, `.DS_Store`, berkas `run-dev-mac`).

Kriteria selesai spec yang dibuktikan di sini: pytest + cakupan ≥ 80%, ruff/mypy bersih, frontend hijau, `test_katalog_kasus` cocok dua arah, `test_arsitektur` dan `test_kontrak_openapi` hijau. Uji naik-turun migrasi sudah di Task 12 Step 8; E2E 6/6 di Task 16 Step 3.

- [ ] **Step 4: Commit** (bila diizinkan)

```bash
git add AGENTS.md docs/refactoring/testing-ci.md
git commit -m "docs: aturan operator terbaru dan mekanisme uji skenario"
```

---

## Cakupan spec

| Bagian spec | Tugas |
|---|---|
| Arsitektur mekanisme uji, dunia, benih, Aktor, berkas uji | 2 |
| Penanda dan penegak katalog | 3, 13 |
| Katalog KB-01…KB-49 | 3 (A), 4–6 (B), 7–12 (P) |
| P-1 peran & wilayah massal | 7 (backend), 14 (frontend) |
| P-2 ganti sandi | 8 |
| P-3 hapus beserta antrean | 9 |
| P-4 periode basi | 10 |
| P-5 validasi angka | 11 |
| P-6 tolak & gugurkan unggahan | 12 (backend), 14 (frontend) |
| P-7 dokumen | 17 |
| E2E harness, selektor, skenario, runbook, risiko | 1 (spike), 14 (`data-uji`), 15, 16 |
| Kriteria selesai | 12 Step 8, 13 Step 3, 16 Step 3, 17 Step 3 |

