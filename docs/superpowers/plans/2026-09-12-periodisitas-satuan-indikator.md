# Periodisitas Indikator, Rilis Terbaru, dan Satuan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setiap indikator punya periodisitas eksplisit dan satuan terisi; kartu menampilkan rilis terbaru di tahun terpilih dengan label periode yang benar, pembanding periode sama tahun lalu, dan satuan yang jelas di seluruh halaman.

**Architecture:** Kolom baru `indikator.periodisitas` (nullable, NULL = tahunan) dan `indikator.bulan_rilis` (JSON opsional). `nilai_indikator.periode` = urutan periode di dalam periodisitas (1–12). Label, pilihan formulir, dan validasi dipusatkan di satu modul murni `backend/app/services/periode.py`; kolom `label_periode` dihapus. Isi awal satuan/periodisitas berasal dari `src/etl/config/atribut_indikator.yaml`, dipakai seed, unggahan workbook, dan CLI `perbarui-periode-satuan`.

**Tech Stack:** FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, pytest, openpyxl, PyYAML; React + Vite, Vitest (jsdom).

**Spec:** `docs/superpowers/specs/2026-09-11-periodisitas-satuan-indikator-design.md`

## Global Constraints

- Komentar dan pesan commit berbahasa Indonesia; komentar menjelaskan **mengapa**.
- Backend: `from __future__ import annotations`; nama fungsi baru berbahasa Indonesia; konstanta domain lewat enum (`Periodisitas`, `JenisNilai`), bukan literal; kode provinsi lewat `KODE_PROVINSI`.
- Arah ketergantungan `routers -> services -> repositories -> models` (ditegakkan `tests/unit/test_arsitektur.py`): service tidak mengimpor FastAPI; `text(...)` hanya di `repositories/` dan migrasi; router tanpa `for`/`while` dan tanpa dict > 5 kunci.
- Label periode memakai **satu bentuk saja**: nama bulan bila ditentukan ("Maret 2025"), urutan generik bila tidak ("Semester 1 2025", "Triwulan III 2025"). Tidak pernah "Semester 1 (Maret)".
- Perubahan dibandingkan dengan **periode yang sama tahun lalu**; tanpa pasangan → `perubahan` null. Tidak ada perbandingan lintas bentuk (bulan vs tahunan).
- Nilai dengan `usulan_id` terisi tidak pernah ditimpa atau dihapus oleh jalur massal (seed, unggahan, CLI).
- Perubahan kontrak API diperbarui di `tests/api/test_kontrak.py` dalam commit yang sama beserta alasannya.
- Perintah Python memakai `.venv-sebatik/bin/python`; frontend dijalankan dari `frontend/` dengan `pnpm`.
- Cuplikan kode di rencana ini benar secara isi, tetapi belum tentu persis mengikuti format ruff. Sebelum setiap commit jalankan `.venv-sebatik/bin/python -m ruff format <berkas Python yang diubah>`; CI memeriksa `ruff format --check`.
- Impor tambahan di cuplikan tes (mis. `from backend.app.models import Indikator, NilaiIndikator` di Task 2) digabung ke blok impor di kepala berkas, bukan ditaruh di tengah.
- CI: `pytest --cov=backend/app --cov=src --cov-fail-under=80`, `ruff check .`, `ruff format --check .`, `mypy backend src`, `pnpm lint`, `pnpm test`, `pnpm build`.
- **Aturan workspace:** jangan commit, push, atau menjalankan migrasi terhadap basis data lokal/bersama tanpa izin eksplisit user. Langkah "Commit" di bawah hanya dijalankan bila user sudah memberi izin commit untuk eksekusi rencana ini; bila belum, lewati dan lanjutkan. Langkah migrasi basis data lokal di Task 12 wajib menunggu izin.

## Peta berkas

| Berkas | Tanggung jawab |
|---|---|
| `backend/app/models/enums.py` | Enum `Periodisitas`, `JUMLAH_PERIODE`, `PERIODISITAS` |
| `backend/app/services/periode.py` (baru) | Label, nama periode, pilihan formulir, validasi periode/bulan rilis, pencari pembanding |
| `backend/app/models/indikator.py`, `models/tata_kelola.py` | Kolom baru, CHECK 1–12, hapus `label_periode`, properti `tahun_asal` |
| `backend/alembic/versions/0005_periodisitas_indikator.py` (baru) | Migrasi skema |
| `backend/app/repositories/nilai.py` | Upsert tanpa label, penanda baris pengisi, query baris teks tahunan master, hapus |
| `src/etl/config/atribut_indikator.yaml` (baru), `src/etl/config/atribut.py` (baru) | Satuan + periodisitas + bulan rilis per indikator, pemuat tervalidasi |
| `src/etl/transform/periode.py` (baru) | Pemecah sel `a;b` menjadi baris per periode |
| `src/etl/units.py` | `indicator_unit()` membaca YAML |
| `src/etl/database.py`, `scripts/ekspor_seed_indikator.py`, `backend/app/data/indikator_seed.json` | Jalur workbook dan seed memakai atribut + pemecah |
| `backend/app/cli.py` | Perintah `perbarui-periode-satuan` |
| `backend/app/services/{beranda,insight,explorer,capaian,verifikasi,indikator,ekspor,nilai}.py`, `routers/{usulan,admin}.py`, `schemas/{beranda,insight,explorer,indikator}.py` | Label, pembanding, validasi usulan, katalog pilihan periode, CRUD admin |
| `frontend/src/lib/format.js` | Aturan satuan, keterangan, teks perbandingan |
| `frontend/src/components/home/MacroCards.jsx`, `pages/{HomePage,InsightPage,IndicatorExplorerPage,AdminPage}.jsx` | Tampilan kartu dan formulir |
| `frontend/src/components/admin/PilihanPeriode.jsx` (baru), `components/admin/IndikatorManager.jsx` | Pilihan periode usulan, editor periodisitas |
| `AGENTS.md` | Makna `periode` dan perintah CLI baru |

---

### Task 1: Enum `Periodisitas` dan modul murni `services/periode.py`

**Files:**
- Modify: `backend/app/models/enums.py`
- Modify: `backend/app/models/__init__.py`
- Create: `backend/app/services/periode.py`
- Test: `tests/unit/test_periode.py`

**Interfaces:**
- Produces:
  - `backend.app.models.Periodisitas` (StrEnum: `TAHUNAN`, `SEMESTERAN`, `TRIWULANAN`, `BULANAN`), `JUMLAH_PERIODE: dict[Periodisitas, int]`, `PERIODISITAS: tuple[Periodisitas, ...]`
  - `periode.periodisitas_dari(nilai: str | None) -> Periodisitas`
  - `periode.nama_periode(jenis: Periodisitas, bulan: Sequence[int], urutan: int) -> str`
  - `periode.label(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None, periode: int | None, tahun: int) -> str`
  - `periode.pilihan_periode(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None) -> list[tuple[int, str]]`
  - `periode.periksa_periode(*, nama_indikator: str, periodisitas: str | None, bulan_rilis: Sequence[int] | None, jenis: str, periode: int | None) -> Penolakan | None`
  - `periode.periksa_atribut_periode(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None) -> Penolakan | None`
  - `periode.baca_bulan_rilis(teks: str | None) -> list[int] | None | Penolakan`

- [ ] **Step 1: Tulis tes yang gagal** — `tests/unit/test_periode.py`

```python
"""Aturan periode rilis: label satu-bentuk, pilihan formulir, validasi."""

from __future__ import annotations

import pytest

from backend.app.models import JenisNilai, Periodisitas
from backend.app.services import Penolakan
from backend.app.services import periode as svc


@pytest.mark.parametrize(
    ("periodisitas", "bulan", "urutan", "tahun", "harapan"),
    [
        (None, None, None, 2025, "2025"),
        ("TAHUNAN", None, None, 2025, "2025"),
        ("TAHUNAN", [8], None, 2025, "Agustus 2025"),
        ("SEMESTERAN", [3, 9], 1, 2025, "Maret 2025"),
        ("SEMESTERAN", [2, 8], 2, 2025, "Agustus 2025"),
        ("SEMESTERAN", None, 1, 2025, "Semester 1 2025"),
        ("TRIWULANAN", None, 3, 2025, "Triwulan III 2025"),
        ("TRIWULANAN", [3, 6, 9, 12], 2, 2025, "Juni 2025"),
        ("BULANAN", None, 8, 2025, "Agustus 2025"),
        ("SEMESTERAN", [3, 9], None, 2025, "Tahun 2025 (rilis tidak tercatat)"),
        ("BULANAN", None, None, 2024, "Tahun 2024 (rilis tidak tercatat)"),
    ],
)
def test_label_memakai_satu_bentuk(periodisitas, bulan, urutan, tahun, harapan):
    assert svc.label(periodisitas=periodisitas, bulan_rilis=bulan, periode=urutan, tahun=tahun) == harapan


def test_label_tidak_pernah_menggabungkan_urutan_dan_bulan():
    teks = svc.label(periodisitas="SEMESTERAN", bulan_rilis=[3, 9], periode=1, tahun=2025)
    assert "Semester" not in teks


def test_periodisitas_kosong_diperlakukan_tahunan():
    assert svc.periodisitas_dari(None) is Periodisitas.TAHUNAN
    assert svc.periodisitas_dari("") is Periodisitas.TAHUNAN


def test_pilihan_periode_mengikuti_periodisitas():
    assert svc.pilihan_periode(periodisitas="SEMESTERAN", bulan_rilis=[3, 9]) == [(1, "Maret"), (2, "September")]
    assert svc.pilihan_periode(periodisitas="SEMESTERAN", bulan_rilis=None) == [(1, "Semester 1"), (2, "Semester 2")]
    assert [nama for _, nama in svc.pilihan_periode(periodisitas="TRIWULANAN", bulan_rilis=None)] == [
        "Triwulan I",
        "Triwulan II",
        "Triwulan III",
        "Triwulan IV",
    ]
    assert len(svc.pilihan_periode(periodisitas="BULANAN", bulan_rilis=None)) == 12
    assert svc.pilihan_periode(periodisitas="TAHUNAN", bulan_rilis=[8]) == []
    assert svc.pilihan_periode(periodisitas=None, bulan_rilis=None) == []


def _periksa(**ubah):
    baku = {
        "nama_indikator": "Tingkat kemiskinan",
        "periodisitas": "SEMESTERAN",
        "bulan_rilis": [3, 9],
        "jenis": JenisNilai.REALISASI,
        "periode": 1,
    }
    return svc.periksa_periode(**{**baku, **ubah})


def test_periksa_periode_menerima_realisasi_berkala_yang_sah():
    assert _periksa() is None
    assert _periksa(periode=2) is None


def test_periksa_periode_menolak_realisasi_berkala_tanpa_periode():
    penolakan = _periksa(periode=None)
    assert isinstance(penolakan, Penolakan)
    assert penolakan.kode == 422
    assert "Maret atau September" in penolakan.pesan


def test_periksa_periode_menolak_urutan_di_luar_rentang():
    assert _periksa(periode=3).kode == 422


def test_periksa_periode_target_selalu_tahunan():
    assert _periksa(jenis=JenisNilai.TARGET, periode=None) is None
    assert _periksa(jenis=JenisNilai.TARGET, periode=1).kode == 422


def test_periksa_periode_indikator_tahunan_menolak_periode():
    assert _periksa(periodisitas="TAHUNAN", bulan_rilis=None, periode=None) is None
    assert _periksa(periodisitas=None, bulan_rilis=None, periode=2).kode == 422


@pytest.mark.parametrize(
    ("periodisitas", "bulan", "sah"),
    [
        ("SEMESTERAN", [3, 9], True),
        ("SEMESTERAN", None, True),
        ("SEMESTERAN", [3], False),
        ("SEMESTERAN", [9, 3], False),
        ("TRIWULANAN", [3, 6, 9, 12], True),
        ("TRIWULANAN", [3, 6], False),
        ("TAHUNAN", [8], True),
        ("TAHUNAN", [2, 8], False),
        ("BULANAN", [1], False),
        ("SEMESTERAN", [0, 13], False),
        ("HARIAN", None, False),
        (None, None, True),
    ],
)
def test_periksa_atribut_periode(periodisitas, bulan, sah):
    assert (svc.periksa_atribut_periode(periodisitas=periodisitas, bulan_rilis=bulan) is None) is sah


def test_baca_bulan_rilis_dari_isian_form():
    assert svc.baca_bulan_rilis("3,9") == [3, 9]
    assert svc.baca_bulan_rilis(" 2, 8 ") == [2, 8]
    assert svc.baca_bulan_rilis("") is None
    assert svc.baca_bulan_rilis(None) is None
    assert isinstance(svc.baca_bulan_rilis("Maret"), Penolakan)
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/unit/test_periode.py -q`
Expected: FAIL — `ImportError: cannot import name 'Periodisitas'`.

- [ ] **Step 3: Tambah enum** — sisipkan di `backend/app/models/enums.py` setelah kelas `StatusRpjmd`, lalu tambah konstanta di bawah `STATUS_VERIFIKASI = tuple(StatusVerifikasi)`:

```python
class Periodisitas(StrEnum):
    """Seberapa sering satu indikator dirilis dalam setahun."""

    TAHUNAN = "TAHUNAN"
    SEMESTERAN = "SEMESTERAN"
    TRIWULANAN = "TRIWULANAN"
    BULANAN = "BULANAN"
```

```python
PERIODISITAS = tuple(Periodisitas)

# Jumlah periode per tahun. `nilai_indikator.periode` menyimpan urutan 1..N di
# dalam periodisitas indikatornya; tahunan tidak punya periode (NULL).
JUMLAH_PERIODE: dict[Periodisitas, int] = {
    Periodisitas.TAHUNAN: 0,
    Periodisitas.SEMESTERAN: 2,
    Periodisitas.TRIWULANAN: 4,
    Periodisitas.BULANAN: 12,
}
```

Di `backend/app/models/__init__.py`, tambahkan `JUMLAH_PERIODE`, `PERIODISITAS`, dan `Periodisitas` ke blok `from .enums import (...)` dan ke `__all__` (urut abjad seperti entri lain).

- [ ] **Step 4: Tulis modul** — `backend/app/services/periode.py`

```python
"""Aturan periode rilis indikator: label, pilihan formulir, dan validasi.

`nilai_indikator.periode` menyimpan URUTAN periode di dalam periodisitas
indikatornya (semester 1–2, triwulan 1–4, bulan 1–12); NULL berarti nilai
tahunan. Nama bulan rilis per indikator (`bulan_rilis`) opsional.

Label memakai satu bentuk saja — nama bulan bila bulannya ditentukan, urutan
generik bila tidak. Gabungan seperti "Semester 1 (Maret)" sengaja tidak pernah
dibentuk: dua penanda untuk satu hal hanya menambah kata tanpa menambah makna.
"""

from __future__ import annotations

from collections.abc import Sequence

from ..models import JUMLAH_PERIODE, PERIODISITAS, JenisNilai, Periodisitas
from . import Penolakan

NAMA_BULAN = (
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
)
ROMAWI = ("I", "II", "III", "IV")


def periodisitas_dari(nilai: str | None) -> Periodisitas:
    """NULL berarti belum ditetapkan, dan diperlakukan sebagai tahunan."""
    return Periodisitas(nilai) if nilai else Periodisitas.TAHUNAN


def nama_periode(jenis: Periodisitas, bulan: Sequence[int], urutan: int) -> str:
    """Nama satu periode tanpa tahun; dipakai label dan pilihan formulir."""
    if jenis == Periodisitas.BULANAN and 1 <= urutan <= len(NAMA_BULAN):
        return NAMA_BULAN[urutan - 1]
    if JUMLAH_PERIODE[jenis] and len(bulan) == JUMLAH_PERIODE[jenis] and 1 <= urutan <= len(bulan):
        return NAMA_BULAN[bulan[urutan - 1] - 1]
    if jenis == Periodisitas.SEMESTERAN:
        return f"Semester {urutan}"
    if jenis == Periodisitas.TRIWULANAN and 1 <= urutan <= len(ROMAWI):
        return f"Triwulan {ROMAWI[urutan - 1]}"
    return f"Periode {urutan}"


def label(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None, periode: int | None, tahun: int) -> str:
    """Label waktu satu nilai, lengkap dengan tahunnya."""
    jenis = periodisitas_dari(periodisitas)
    bulan = list(bulan_rilis or [])
    if periode is None:
        if jenis == Periodisitas.TAHUNAN:
            return f"{NAMA_BULAN[bulan[0] - 1]} {tahun}" if len(bulan) == 1 else str(tahun)
        # Angka lama indikator berkala yang tidak mencatat rilis mana: jangan
        # diklaim sebagai Maret atau September tanpa bukti.
        return f"Tahun {tahun} (rilis tidak tercatat)"
    return f"{nama_periode(jenis, bulan, periode)} {tahun}"


def pilihan_periode(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None) -> list[tuple[int, str]]:
    """Pilihan periode untuk formulir usulan; daftar kosong berarti nilai tahunan."""
    jenis = periodisitas_dari(periodisitas)
    bulan = list(bulan_rilis or [])
    return [(urutan, nama_periode(jenis, bulan, urutan)) for urutan in range(1, JUMLAH_PERIODE[jenis] + 1)]


def _sebutkan(nama: Sequence[str]) -> str:
    if len(nama) <= 2:
        return " atau ".join(nama)
    return ", ".join(nama[:-1]) + ", atau " + nama[-1]


def periksa_periode(
    *,
    nama_indikator: str,
    periodisitas: str | None,
    bulan_rilis: Sequence[int] | None,
    jenis: str,
    periode: int | None,
) -> Penolakan | None:
    """Target selalu tahunan; realisasi indikator berkala wajib memilih periodenya."""
    pilihan = pilihan_periode(periodisitas=periodisitas, bulan_rilis=bulan_rilis)
    if jenis == JenisNilai.TARGET or not pilihan:
        if periode is None:
            return None
        alasan = "nilai target" if jenis == JenisNilai.TARGET else "indikator tahunan"
        return Penolakan(422, f"Periode tidak berlaku untuk {alasan}; kosongkan pilihan periode")
    if periode not in {urutan for urutan, _ in pilihan}:
        daftar = _sebutkan([nama for _, nama in pilihan])
        return Penolakan(422, f"{nama_indikator} dilaporkan per {daftar}; pilih salah satu periode")
    return None


def periksa_atribut_periode(*, periodisitas: str | None, bulan_rilis: Sequence[int] | None) -> Penolakan | None:
    """Bulan rilis opsional, tetapi bila diisi jumlahnya harus pas dengan periodisitas."""
    if periodisitas and periodisitas not in PERIODISITAS:
        return Penolakan(422, f"Periodisitas '{periodisitas}' tidak dikenal")
    bulan = list(bulan_rilis or [])
    if not bulan:
        return None
    jenis = periodisitas_dari(periodisitas)
    if any(not 1 <= b <= 12 for b in bulan):
        return Penolakan(422, "Bulan rilis harus berupa angka 1–12")
    if jenis == Periodisitas.BULANAN:
        return Penolakan(422, "Indikator bulanan tidak memakai bulan rilis")
    diharapkan = 1 if jenis == Periodisitas.TAHUNAN else JUMLAH_PERIODE[jenis]
    if len(bulan) != diharapkan:
        return Penolakan(
            422, f"Indikator {jenis.value.lower()} membutuhkan {diharapkan} bulan rilis, atau kosongkan semuanya"
        )
    if bulan != sorted(set(bulan)):
        return Penolakan(422, "Bulan rilis harus berurutan dan tidak berulang")
    return None


def baca_bulan_rilis(teks: str | None) -> list[int] | None | Penolakan:
    """Isian form "3,9" -> [3, 9]; kosong berarti bulan rilis tidak ditentukan."""
    if teks is None or not teks.strip():
        return None
    try:
        return [int(bagian) for bagian in teks.split(",") if bagian.strip()]
    except ValueError:
        return Penolakan(422, "Bulan rilis harus berupa angka bulan, mis. 3,9")
```

- [ ] **Step 5: Jalankan tes, pastikan lulus**

Run: `.venv-sebatik/bin/python -m pytest tests/unit/test_periode.py tests/unit/test_arsitektur.py -q`
Expected: PASS.

- [ ] **Step 6: Lint + tipe**

Run: `.venv-sebatik/bin/ruff check backend/app/services/periode.py backend/app/models tests/unit/test_periode.py && .venv-sebatik/bin/mypy backend/app/services/periode.py`
Expected: tanpa galat.

- [ ] **Step 7: Commit** (hanya bila diizinkan)

```bash
git add backend/app/models/enums.py backend/app/models/__init__.py backend/app/services/periode.py tests/unit/test_periode.py
git commit -m "feat: aturan periode rilis indikator dalam satu modul murni"
```

---

### Task 2: Skema — kolom periodisitas, CHECK 1–12, hapus `label_periode`, label dihitung

Menghapus kolom memaksa semua pembaca `label_periode` pindah ke `services/periode.py` dalam task yang sama.

**Files:**
- Modify: `backend/app/models/indikator.py`, `backend/app/models/tata_kelola.py:58`
- Create: `backend/alembic/versions/0005_periodisitas_indikator.py`
- Modify: `backend/app/repositories/nilai.py:1-9,185-225,296-349`
- Modify: `backend/app/services/periode.py` (tambah `label_baris`)
- Modify: `backend/app/services/verifikasi.py:72-106`, `backend/app/services/nilai.py:63-74`
- Modify: `backend/app/services/beranda.py:67-69,90-92`, `explorer.py:95-99`, `capaian.py:329-331`, `insight.py:44-50`
- Modify: `scripts/migrasi_ke_skema_target.py:471,490`
- Test: `tests/unit/test_periode.py`, `tests/integrasi/test_migrasi.py`, `tests/integrasi/test_repositories.py`, `tests/integrasi/test_alur_verifikasi.py:169`, `tests/integrasi/test_migrasi_data.py:343`, `tests/unit/test_services_analitik.py:204-208`, `tests/api/conftest.py:96-98,151`

**Interfaces:**
- Consumes: Task 1 (`label`, `Periodisitas`, `PERIODISITAS`).
- Produces:
  - `Indikator.periodisitas: str | None`, `Indikator.bulan_rilis: list[int] | None`
  - `NilaiIndikator.tahun_asal -> int` (properti), `NilaiIndikator.jadikan_pengisi(tahun_asal: int) -> None`
  - `periode.label_baris(indikator: Indikator, baris: NilaiIndikator) -> str`
  - `repo_nilai.upsert(...)` **tanpa** parameter `label_periode`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `tests/unit/test_periode.py`:

```python
from backend.app.models import Indikator, NilaiIndikator


def _tpt() -> Indikator:
    return Indikator(
        id_indikator="IUP-028", kategori="IUP", nama_indikator="TPT", periodisitas="SEMESTERAN", bulan_rilis=[2, 8]
    )


def test_label_baris_memakai_bulan_rilis_indikator():
    baris = NilaiIndikator(id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis="realisasi", periode=2)
    assert svc.label_baris(_tpt(), baris) == "Agustus 2025"


def test_label_baris_pengisi_celah_memakai_tahun_asal():
    """Nilai 2023 yang dipinjam untuk mengisi 2025 tidak boleh berlabel 2025."""
    baris = NilaiIndikator(id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis="realisasi", periode=2)
    baris.jadikan_pengisi(2023)
    assert baris.tahun == 2025
    assert svc.label_baris(_tpt(), baris) == "Agustus 2023"
```

Di `tests/integrasi/test_migrasi.py`: hapus `"label_periode",` dari himpunan di `test_nilai_indikator_menggantikan_enam_tabel_lama`, lalu tambahkan:

```python
def test_indikator_punya_kolom_periodisitas(engine_uji):
    kolom = {c["name"] for c in inspect(engine_uji).get_columns("indikator")}
    assert {"periodisitas", "bulan_rilis"} <= kolom
    assert "label_periode" not in {c["name"] for c in inspect(engine_uji).get_columns("nilai_indikator")}


def test_periode_bulanan_diterima_dan_downgrade_menolaknya(db_kosong: str):
    """Rentang 1–12 menampung data bulanan; downgrade tidak boleh memotongnya diam-diam."""
    from sqlalchemy import text

    config = _config(db_kosong)
    lama = os.environ.get("SEBATIK_DATABASE_URL")
    os.environ["SEBATIK_DATABASE_URL"] = db_kosong
    try:
        command.upgrade(config, "head")
        mesin = create_engine(db_kosong)
        with mesin.begin() as koneksi:
            koneksi.execute(
                text(
                    "INSERT INTO indikator (id_indikator, kategori, nama_indikator, is_proxy,"
                    " arah_baik_terverifikasi, status_verifikasi, periodisitas)"
                    " VALUES ('IUP-050', 'IUP', 'Inflasi', 0, 0, 'DISETUJUI', 'BULANAN')"
                )
            )
            koneksi.execute(
                text(
                    "INSERT INTO nilai_indikator (id_indikator, wilayah_kode, tahun, jenis, periode, nilai,"
                    " status_verifikasi) VALUES ('IUP-050', '65', 2025, 'realisasi', 12, 2.5, 'DISETUJUI')"
                )
            )
        mesin.dispose()
        with pytest.raises(RuntimeError, match="periode > 4"):
            command.downgrade(config, "0004_usulan_massal")
    finally:
        if lama is None:
            os.environ.pop("SEBATIK_DATABASE_URL", None)
        else:
            os.environ["SEBATIK_DATABASE_URL"] = lama
```

Di `tests/integrasi/test_repositories.py`, tambahkan setelah `test_seri_tampilan_mengisi_tahun_kosong_dengan_nilai_terdekat`:

```python
def test_seri_menandai_tahun_asal_baris_pengisi(session, indikator_uji):
    _sisip_nilai(session, tahun=2023, nilai=8.5)

    seri = {baris.tahun: baris for baris in repo_nilai.seri(session, "ISV-001", PROVINSI, JenisNilai.REALISASI)}

    assert seri[2023].tahun_asal == 2023
    assert seri[2025].tahun_asal == 2023
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/unit/test_periode.py tests/integrasi/test_migrasi.py tests/integrasi/test_repositories.py -q`
Expected: FAIL — `TypeError: 'periodisitas' is an invalid keyword argument for Indikator` dan kolom `periodisitas` tidak ada.

- [ ] **Step 3: Ubah model**

`backend/app/models/indikator.py` — impor `JSON` dari `sqlalchemy` dan `PERIODISITAS` dari `.enums`. Sisipkan setelah `tahun_terakhir`:

```python
    # NULL = belum ditetapkan dan diperlakukan sebagai tahunan
    # (services/periode.periodisitas_dari). Sengaja nullable: `cli
    # perbarui-periode-satuan` harus bisa membedakan "belum diisi" dari pilihan
    # admin, sesuatu yang tidak mungkin bila kolomnya ber-default TAHUNAN.
    periodisitas: Mapped[str | None] = mapped_column(String(12))
    # Nama bulan rilis per periode, opsional — mis. [3, 9] untuk Maret/September.
    bulan_rilis: Mapped[list[int] | None] = mapped_column(JSON)
```

Tambahkan ke `Indikator.__table_args__`:

```python
        CheckConstraint(
            "periodisitas IS NULL OR periodisitas IN (" + ",".join(f"'{item}'" for item in PERIODISITAS) + ")",
            name="ck_indikator_periodisitas",
        ),
```

Di `NilaiIndikator`: hapus baris `label_periode: Mapped[str | None] = mapped_column(String(40))`; ganti CHECK periode menjadi `CheckConstraint("periode IS NULL OR periode BETWEEN 1 AND 12", name="ck_nilai_indikator_periode")`; ganti butir kedua docstring kelas menjadi:

```
    - `periode` NULL berarti nilai tahunan; 1..N adalah urutan periode di dalam
      periodisitas indikator (semester 1–2, triwulan 1–4, bulan 1–12). Rilis
      periode terbaru yang disetujui menggantikan nilai tahunan saat ditampilkan.
```

Tambahkan di bawah properti `is_periode`:

```python
    @property
    def tahun_asal(self) -> int:
        """Tahun asal data. Berbeda dari `tahun` hanya pada baris pengisi celah `seri()`."""
        return int(self.__dict__.get("_tahun_asal", self.tahun))

    def jadikan_pengisi(self, tahun_asal: int) -> None:
        """Tandai baris sintetis. Disimpan di luar atribut ORM, jadi tidak pernah ikut ditulis."""
        self.__dict__["_tahun_asal"] = tahun_asal
```

`backend/app/models/tata_kelola.py:58` — ganti menjadi `CheckConstraint("periode IS NULL OR periode BETWEEN 1 AND 12", name="ck_usulan_periode"),`.

- [ ] **Step 4: Tulis migrasi** — `backend/alembic/versions/0005_periodisitas_indikator.py`

```python
"""Periodisitas indikator dan periode 1–12; label periode dihitung saat dibaca.

`nilai_indikator.periode` kini urutan periode di dalam periodisitas indikator
(semester 1–2, triwulan 1–4, bulan 1–12). Rentang CHECK diperluas dari 1–4
supaya data bulanan muat. `label_periode` dihapus: labelnya diturunkan dari
periodisitas + bulan rilis indikator (services/periode.py), sehingga tidak ada
dua sumber kebenaran. Aman karena belum ada baris yang memakai `periode`.

Revision ID: 0005_periodisitas_indikator
Revises: 0004_usulan_massal
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0005_periodisitas_indikator"
down_revision = "0004_usulan_massal"
branch_labels = None
depends_on = None

PERIODISITAS = "periodisitas IS NULL OR periodisitas IN ('TAHUNAN','SEMESTERAN','TRIWULANAN','BULANAN')"
PERIKSA_BULANAN = (
    ("nilai_indikator", "SELECT COUNT(*) FROM nilai_indikator WHERE periode > 4"),
    ("usulan_nilai", "SELECT COUNT(*) FROM usulan_nilai WHERE periode > 4"),
)


def upgrade() -> None:
    # batch_alter_table wajib: SQLite tidak punya ALTER CONSTRAINT/DROP COLUMN
    # yang lengkap, jadi Alembic membangun ulang tabelnya. Sudah diuji: CHECK
    # bernama ikut terbaca dan dapat diganti di SQLite maupun PostgreSQL.
    with op.batch_alter_table("indikator") as batch:
        batch.add_column(sa.Column("periodisitas", sa.String(length=12), nullable=True))
        batch.add_column(sa.Column("bulan_rilis", sa.JSON(), nullable=True))
        batch.create_check_constraint("ck_indikator_periodisitas", PERIODISITAS)
    with op.batch_alter_table("nilai_indikator") as batch:
        batch.drop_constraint("ck_nilai_indikator_periode", type_="check")
        batch.create_check_constraint("ck_nilai_indikator_periode", "periode IS NULL OR periode BETWEEN 1 AND 12")
        batch.drop_column("label_periode")
    with op.batch_alter_table("usulan_nilai") as batch:
        batch.drop_constraint("ck_usulan_periode", type_="check")
        batch.create_check_constraint("ck_usulan_periode", "periode IS NULL OR periode BETWEEN 1 AND 12")


def downgrade() -> None:
    # Gagal keras bila sudah ada data bulanan: CHECK 1–4 lama akan menolaknya,
    # dan membuangnya diam-diam jauh lebih buruk daripada downgrade yang gagal.
    koneksi = op.get_bind()
    for tabel, sql in PERIKSA_BULANAN:
        jumlah = koneksi.execute(sa.text(sql)).scalar()
        if jumlah:
            raise RuntimeError(f"{tabel} memuat {jumlah} baris periode > 4; downgrade akan melanggar CHECK 1–4")
    with op.batch_alter_table("usulan_nilai") as batch:
        batch.drop_constraint("ck_usulan_periode", type_="check")
        batch.create_check_constraint("ck_usulan_periode", "periode IS NULL OR periode BETWEEN 1 AND 4")
    with op.batch_alter_table("nilai_indikator") as batch:
        batch.add_column(sa.Column("label_periode", sa.String(length=40), nullable=True))
        batch.drop_constraint("ck_nilai_indikator_periode", type_="check")
        batch.create_check_constraint("ck_nilai_indikator_periode", "periode IS NULL OR periode BETWEEN 1 AND 4")
    with op.batch_alter_table("indikator") as batch:
        batch.drop_constraint("ck_indikator_periodisitas", type_="check")
        batch.drop_column("bulan_rilis")
        batch.drop_column("periodisitas")
```

- [ ] **Step 5: Repository nilai**

`backend/app/repositories/nilai.py`:
- Docstring modul, butir kedua → ``- `periode IS NULL` = nilai tahunan; `periode` terisi = urutan periode di dalam periodisitas indikator.``
- Di `seri()`, ganti pembuatan baris sintetis menjadi (hapus `label_periode=...`, tandai tahun asal):

```python
            pengisi = NilaiIndikator(
                id_indikator=sumber.id_indikator,
                wilayah_kode=sumber.wilayah_kode,
                tahun=tahun,
                jenis=JenisNilai.REALISASI,
                periode=sumber.periode,
                nilai=sumber.nilai,
                nilai_teks=sumber.nilai_teks,
                satuan_catatan=f"Menggunakan nilai terdekat tahun {sumber.tahun}",
                sumber=sumber.sumber,
                status_verifikasi=StatusVerifikasi.DISETUJUI,
            )
            # Label periode dihitung dari tahun ASAL datanya, bukan tahun tampil.
            pengisi.jadikan_pengisi(sumber.tahun_asal)
            terpilih[(tahun, JenisNilai.REALISASI)] = pengisi
```

- Di `upsert()`: hapus parameter `label_periode: str | None = None,` dan baris `baris.label_periode = label_periode`.

- [ ] **Step 6: `label_baris` dan pemakainya**

Tambahkan ke `backend/app/services/periode.py` (impor `Indikator, NilaiIndikator` dari `..models`):

```python
def label_baris(indikator: Indikator, baris: NilaiIndikator) -> str:
    """Label satu baris nilai; tahunnya tahun ASAL data, bukan tahun tampil.

    Baris pengisi celah dari `repositories.nilai.seri()` meminjam angka tahun
    lain — labelnya harus jujur soal tahun yang dipinjam itu.
    """
    return label(
        periodisitas=indikator.periodisitas,
        bulan_rilis=indikator.bulan_rilis,
        periode=baris.periode,
        tahun=baris.tahun_asal,
    )
```

Ganti setiap pemanggilan label lama (impor `from . import periode as svc_periode` di tiap berkas):

- `services/beranda.py` `_kartu_makro` dan `_kartu_visi`:
  `"label_periode": svc_periode.label_baris(indikator, sekarang) if sekarang else None,` (untuk `_kartu_visi` variabelnya `realisasi`).
- `services/explorer.py` di `detail()`:
  `"label_periode": svc_periode.label_baris(indikator, baris_realisasi) if baris_realisasi else None,`
- `services/capaian.py` di `detail()`:
  `"label_periode": svc_periode.label_baris(indikator, baris),`
- `services/insight.py` `_kartu` — ganti blok `label = (...)` menjadi:

```python
    baris_tampil = periode or terakhir
    label = svc_periode.label_baris(indikator, baris_tampil) if baris_tampil is not None else None
```

Hapus `label_periode_tampil` dari `services/nilai.py`. Di `services/verifikasi.py` hapus fungsi `label_periode`, dan di `putuskan()` hapus baris `indikator = repo_indikator.ambil(...)` serta argumen `label_periode=...` pada `repo_nilai.upsert`. Hapus impor `repo_indikator` di berkas itu bila ruff melaporkan F401.

`scripts/migrasi_ke_skema_target.py`: hapus `("label_periode", baris.get("label_periode")),` (±baris 471) dan `"label_periode": baris.get("label_periode"),` (±baris 490).

- [ ] **Step 7: Selaraskan tes lama**
  - `tests/integrasi/test_repositories.py`: hapus argumen `label_periode="Semester 1"`/`"Semester 2"` pada baris 177, 178, 204, 211, 220, dan 331.
  - `tests/integrasi/test_alur_verifikasi.py:169` → `assert (terbaru.periode, terbaru.nilai) == (2, 7.2)`.
  - `tests/integrasi/test_migrasi_data.py:343`: hapus `assert periodik[0].label_periode == "Semester 2"`.
  - `tests/unit/test_services_analitik.py:204-208`: ganti tes menjadi

```python
def test_periode_sah():
    assert svc_verifikasi.periode_sah(4) is True
    assert svc_verifikasi.periode_sah(None) is True
```

  - `tests/api/conftest.py`: pada `indikator("ISV-002", ...)` tambahkan `periodisitas="SEMESTERAN", bulan_rilis=[3, 9]`; ganti baris 151 menjadi
    `baris.append(nilai("ISV-002", 2025, JenisNilai.REALISASI, 6.5, periode=2))` dengan komentar di atasnya diubah menjadi `# Rilis September: harus menggantikan angka tahunan saat ditampilkan.`
    (ISV-001 tetap tahunan karena tes usulan operator mengirim ISV-001 tanpa periode.)

- [ ] **Step 8: Jalankan seluruh backend**

Run: `.venv-sebatik/bin/python -m pytest -q`
Expected: PASS (tiga tes yang memerlukan `data/` boleh SKIP).

- [ ] **Step 9: Lint + tipe**

Run: `.venv-sebatik/bin/python -m ruff check . && .venv-sebatik/bin/python -m ruff format --check . && .venv-sebatik/bin/python -m mypy backend src`
Expected: tanpa galat.

- [ ] **Step 10: Commit** (hanya bila diizinkan)

```bash
git add backend/app/models backend/alembic/versions/0005_periodisitas_indikator.py backend/app/repositories/nilai.py backend/app/services scripts/migrasi_ke_skema_target.py tests
git commit -m "feat: periodisitas indikator dan label periode yang dihitung saat dibaca"
```

---

### Task 3: Atribut indikator (YAML) dan pemecah nilai multi-rilis

**Files:**
- Create: `src/etl/config/atribut_indikator.yaml` (dibangkitkan sekali, lalu di-commit)
- Create: `src/etl/config/atribut.py`
- Create: `src/etl/transform/periode.py`
- Modify: `src/etl/units.py` (seluruh isi)
- Test: `tests/etl/test_atribut.py`, `tests/etl/test_transform_periode.py`

**Interfaces:**
- Consumes: Task 1 (`periksa_atribut_periode`, `JUMLAH_PERIODE`, `Periodisitas`).
- Produces:
  - `src.etl.config.atribut.AtributIndikator` (dataclass beku: `satuan: str | None`, `periodisitas: str`, `bulan_rilis: tuple[int, ...] | None`, `jumlah_periode: int`)
  - `src.etl.config.atribut.atribut_indikator(berkas: Path = BERKAS_ATRIBUT) -> dict[str, AtributIndikator]` (di-cache)
  - `src.etl.config.atribut.AtributTidakValid(ValueError)`
  - `src.etl.transform.periode.pecah_nilai_berkala(teks: str | None, jumlah_periode: int) -> list[float] | None`
  - `src.etl.transform.periode.baris_nilai_berkala(dasar: dict[str, Any], jumlah_periode: int) -> list[dict[str, Any]] | None`

- [ ] **Step 1: Bangkitkan YAML sekali jalan** — simpan skrip berikut di scratchpad (bukan di repo), jalankan dari akar repo **sebelum** `units.py` diubah:

```python
# bangkitkan_atribut.py — sekali jalan, tidak di-commit
import json
import sys
from pathlib import Path

sys.path.insert(0, ".")
from src.etl.units import INDICATOR_UNITS  # daftar posisional lama

# Dua baris duplikat di sumber tanpa satuan; diturunkan dari nama "Persentase…".
SATUAN_TAMBAHAN = {"IUP-008": "Persen (%)", "IUP-009": "Persen (%)"}
# Keputusan sesi 2026-09-11 (spec §4.3). Sisanya TAHUNAN tanpa bulan.
PERIODE = {
    "ISV-004": ("SEMESTERAN", [3, 9]),
    "IUP-014": ("SEMESTERAN", [3, 9]),
    "ISV-005": ("SEMESTERAN", [3, 9]),
    "IUP-028": ("SEMESTERAN", [2, 8]),
    "IUP-030": ("SEMESTERAN", [2, 8]),
    "IUP-050": ("BULANAN", None),
    "IUP-013": ("TAHUNAN", [8]),
    "IUP-025": ("TAHUNAN", [8]),
}
baris = [
    "# Atribut indikator yang tidak tertulis di workbook master.",
    "#",
    "# Satu-satunya sumber satuan, periodisitas, dan bulan rilis untuk ekspor seed,",
    "# unggahan workbook admin, dan `cli perbarui-periode-satuan`. Isian di sini",
    "# hanya mengisi kolom yang masih kosong; koreksi admin lewat CRUD tidak ditimpa.",
    "#",
    "# periodisitas: TAHUNAN | SEMESTERAN | TRIWULANAN | BULANAN",
    "# bulan_rilis : opsional; nama bulan per periode (SEMESTERAN 2, TRIWULANAN 4,",
    "#               TAHUNAN 1). Tanpa bulan, label memakai urutan (Semester 1/2).",
    "",
]
assert len(INDICATOR_UNITS) == 86
for iid in sorted(INDICATOR_UNITS):
    satuan = INDICATOR_UNITS[iid] or SATUAN_TAMBAHAN.get(iid)
    periodisitas, bulan = PERIODE.get(iid, ("TAHUNAN", None))
    baris.append(f"{iid}:")
    baris.append(f"  satuan: {json.dumps(satuan, ensure_ascii=False)}")
    baris.append(f"  periodisitas: {periodisitas}")
    if bulan:
        baris.append(f"  bulan_rilis: {json.dumps(bulan)}")
Path("src/etl/config/atribut_indikator.yaml").write_text("\n".join(baris) + "\n", encoding="utf-8")
print("ditulis", len(INDICATOR_UNITS), "indikator")
```

Run: `.venv-sebatik/bin/python <scratchpad>/bangkitkan_atribut.py`
Expected: `ditulis 86 indikator`. Periksa sekilas: `IUP-028` punya `periodisitas: SEMESTERAN` dan `bulan_rilis: [2, 8]`; `IUP-050` punya `satuan: "Persen (%) y-on-y"`.

- [ ] **Step 2: Tulis tes yang gagal**

`tests/etl/test_atribut.py`:

```python
"""Atribut indikator dari YAML: lengkap, tervalidasi, dan dipakai `indicator_unit`."""

from __future__ import annotations

from collections import Counter

import pytest

from src.etl.config.atribut import AtributTidakValid, atribut_indikator
from src.etl.units import indicator_unit


def test_seluruh_86_indikator_punya_satuan_dan_periodisitas():
    atribut = atribut_indikator()
    assert len(atribut) == 86
    assert all(item.satuan for item in atribut.values())
    assert all(item.periodisitas for item in atribut.values())


def test_keputusan_periodisitas_sesi():
    atribut = atribut_indikator()
    hitung = Counter(item.periodisitas for item in atribut.values())
    assert hitung["SEMESTERAN"] == 5
    assert hitung["BULANAN"] == 1
    assert atribut["IUP-028"].bulan_rilis == (2, 8)
    assert atribut["IUP-028"].jumlah_periode == 2
    assert atribut["ISV-004"].bulan_rilis == (3, 9)
    assert atribut["IUP-050"].bulan_rilis is None
    assert atribut["IUP-013"].periodisitas == "TAHUNAN"
    assert atribut["IUP-013"].bulan_rilis == (8,)


def test_satuan_sejajar_dengan_ekor_nama_indikator():
    atribut = atribut_indikator()
    assert atribut["ISV-001"].satuan == "Juta Rupiah"
    assert atribut["IUP-021"].satuan == "Ribu Orang"
    assert atribut["IUP-050"].satuan == "Persen (%) y-on-y"
    assert atribut["IUP-073"].satuan == "kWh/kapita/tahun"


def test_indicator_unit_membaca_yaml_untuk_id_tiga_dan_dua_digit():
    assert indicator_unit("ISV-001") == "Juta Rupiah"
    # Penomoran rapat ETL lama: IUP-43 adalah IUP ke-43 = IUP-044 di master.
    assert indicator_unit("IUP-43") == indicator_unit("IUP-044") == "Indeks (0–100)"
    assert indicator_unit("IUP-999") is None


def test_bulan_rilis_yang_tidak_cocok_ditolak(tmp_path):
    berkas = tmp_path / "atribut.yaml"
    berkas.write_text('ISV-004:\n  satuan: "Persen (%)"\n  periodisitas: SEMESTERAN\n  bulan_rilis: [3]\n')
    with pytest.raises(AtributTidakValid, match="ISV-004"):
        atribut_indikator.__wrapped__(berkas)


def test_periodisitas_asing_ditolak(tmp_path):
    berkas = tmp_path / "atribut.yaml"
    berkas.write_text("ISV-004:\n  periodisitas: HARIAN\n")
    with pytest.raises(AtributTidakValid, match="HARIAN"):
        atribut_indikator.__wrapped__(berkas)
```

`tests/etl/test_transform_periode.py`:

```python
"""Pemecah sel multi-rilis dipakai tiga jalur: seed, unggahan, dan CLI."""

from __future__ import annotations

from src.etl.transform.periode import baris_nilai_berkala, pecah_nilai_berkala


def test_pecah_titik_koma_menjadi_angka_per_periode():
    assert pecah_nilai_berkala("3.9;3.85", 2) == [3.9, 3.85]
    assert pecah_nilai_berkala("7,1; 7,4", 2) == [7.1, 7.4]


def test_jumlah_tidak_cocok_dibiarkan():
    assert pecah_nilai_berkala("4.10;4.01;9", 2) is None
    assert pecah_nilai_berkala("3.9;3.85", 4) is None


def test_bukan_multi_rilis_dibiarkan():
    assert pecah_nilai_berkala("11,92 - 12,67", 2) is None
    assert pecah_nilai_berkala("Tinggi", 2) is None
    assert pecah_nilai_berkala(None, 2) is None
    assert pecah_nilai_berkala("3.9;3.85", 0) is None


def test_baris_nilai_berkala_mewarisi_kolom_dasar():
    dasar = {"id_indikator": "IUP-028", "tahun": 2025, "jenis": "realisasi", "periode": None,
             "nilai": None, "nilai_teks": "3.9;3.85", "satuan_catatan": "Nilai tidak tunggal", "sumber": "seed"}
    hasil = baris_nilai_berkala(dasar, 2)
    assert [(b["periode"], b["nilai"], b["nilai_teks"], b["satuan_catatan"]) for b in hasil] == [
        (1, 3.9, None, None),
        (2, 3.85, None, None),
    ]
    assert all(b["sumber"] == "seed" and b["tahun"] == 2025 for b in hasil)
    assert baris_nilai_berkala({**dasar, "nilai_teks": "3,9"}, 2) is None
```

- [ ] **Step 3: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/etl/test_atribut.py tests/etl/test_transform_periode.py -q`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.etl.config.atribut'`.

- [ ] **Step 4: Pemuat atribut** — `src/etl/config/atribut.py`

```python
"""Atribut indikator yang tidak tertulis di workbook master: satuan dan periodisitas.

Satu-satunya sumber untuk ekspor seed, unggahan workbook admin, dan
`src.etl.units.indicator_unit`. Menggantikan daftar posisional lama di
`units.py` yang bergeser diam-diam begitu ada ID baru.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import yaml

BERKAS_ATRIBUT = Path(__file__).resolve().parent / "atribut_indikator.yaml"


class AtributTidakValid(ValueError):
    """Berkas atribut melanggar aturan periodisitas atau bulan rilis."""


@dataclass(frozen=True)
class AtributIndikator:
    satuan: str | None
    periodisitas: str
    bulan_rilis: tuple[int, ...] | None
    jumlah_periode: int


@lru_cache(maxsize=1)
def atribut_indikator(berkas: Path = BERKAS_ATRIBUT) -> dict[str, AtributIndikator]:
    """Atribut per ID indikator, divalidasi dengan aturan yang sama seperti admin CRUD.

    Impor backend sengaja di dalam fungsi, mengikuti pola `src/etl/database.py`:
    modul ETL tetap dapat diimpor tanpa menyeret model ORM.
    """
    from backend.app.models import JUMLAH_PERIODE
    from backend.app.services.periode import periksa_atribut_periode, periodisitas_dari

    mentah = yaml.safe_load(berkas.read_text(encoding="utf-8")) or {}
    hasil: dict[str, AtributIndikator] = {}
    for iid, isi in mentah.items():
        isi = isi or {}
        periodisitas = isi.get("periodisitas") or "TAHUNAN"
        bulan = tuple(isi["bulan_rilis"]) if isi.get("bulan_rilis") else None
        penolakan = periksa_atribut_periode(periodisitas=periodisitas, bulan_rilis=bulan)
        if penolakan:
            raise AtributTidakValid(f"{iid}: {penolakan.pesan}")
        jenis = periodisitas_dari(periodisitas)
        hasil[str(iid)] = AtributIndikator(
            satuan=isi.get("satuan"),
            periodisitas=jenis.value,
            bulan_rilis=bulan,
            jumlah_periode=JUMLAH_PERIODE[jenis],
        )
    return hasil
```

- [ ] **Step 5: Ganti isi `src/etl/units.py`**

```python
"""Satuan baku indikator ISV-IUP, dibaca dari `config/atribut_indikator.yaml`.

``None`` berarti satuan belum ditetapkan. Label indeks tetap disimpan sebagai
metadata; cara menampilkannya diputuskan lapisan presentasi.
"""

from __future__ import annotations

from .config.atribut import atribut_indikator


def indicator_unit(indicator_id: str | None) -> str | None:
    raw = str(indicator_id or "").strip().upper()
    atribut = atribut_indikator()
    try:
        category, number = raw.split("-", 1)
        # Tabel ETL lama memakai urutan rapat dua digit (IUP-01..IUP-76),
        # sedangkan master beranda mempertahankan nomor sumber yang berlubang.
        if len(number) <= 2:
            urutan = sorted(kunci for kunci in atribut if kunci.startswith(f"{category}-"))
            posisi = int(number) - 1
            return atribut[urutan[posisi]].satuan if 0 <= posisi < len(urutan) else None
        key = f"{category}-{int(number):03d}"
    except (TypeError, ValueError):
        key = raw
    item = atribut.get(key)
    return item.satuan if item else None
```

- [ ] **Step 6: Pemecah** — `src/etl/transform/periode.py`

```python
"""Pemecah sel nilai multi-rilis, mis. "3.9;3.85" menjadi dua baris periode.

Workbook master menulis rilis semester dalam satu sel tahunan. Tiga jalur —
ekspor seed, unggahan workbook admin, dan `cli perbarui-periode-satuan` —
memakai aturan di sini supaya hasil pecahannya selalu sama.
"""

from __future__ import annotations

import re
from typing import Any

ANGKA_UTUH = re.compile(r"-?\d+(?:[.,]\d+)?")


def pecah_nilai_berkala(teks: str | None, jumlah_periode: int) -> list[float] | None:
    """Angka per periode, atau None bila bentuknya tidak cocok.

    Jumlah angka wajib sama dengan jumlah periode indikator. Selain itu sel
    dibiarkan apa adanya dan pemanggil yang melaporkannya — menebak periode
    mana yang hilang lebih berbahaya daripada tidak memecah.
    """
    if not teks or jumlah_periode < 2 or ";" not in teks:
        return None
    bagian = [potong.strip() for potong in teks.split(";")]
    if len(bagian) != jumlah_periode or not all(ANGKA_UTUH.fullmatch(potong) for potong in bagian):
        return None
    return [float(potong.replace(",", ".")) for potong in bagian]


def baris_nilai_berkala(dasar: dict[str, Any], jumlah_periode: int) -> list[dict[str, Any]] | None:
    """Pecah satu baris nilai tahunan ber-teks multi-rilis menjadi baris per periode."""
    angka = pecah_nilai_berkala(dasar.get("nilai_teks"), jumlah_periode)
    if angka is None:
        return None
    return [
        {**dasar, "periode": urutan, "nilai": nilai, "nilai_teks": None, "satuan_catatan": None}
        for urutan, nilai in enumerate(angka, start=1)
    ]
```

- [ ] **Step 7: Jalankan tes, pastikan lulus**

Run: `.venv-sebatik/bin/python -m pytest tests/etl -q && .venv-sebatik/bin/python -m ruff check src tests/etl && .venv-sebatik/bin/python -m mypy src`
Expected: PASS, tanpa galat lint/tipe.

- [ ] **Step 8: Commit** (hanya bila diizinkan)

```bash
git add src/etl/config/atribut_indikator.yaml src/etl/config/atribut.py src/etl/units.py src/etl/transform/periode.py tests/etl/test_atribut.py tests/etl/test_transform_periode.py
git commit -m "feat: atribut satuan dan periodisitas indikator dalam satu berkas YAML"
```

---

### Task 4: Jalur workbook admin, ekspor seed, dan fixture seed memakai atribut + pemecah

**Files:**
- Modify: `backend/app/repositories/nilai.py` (tambah empat fungsi)
- Modify: `src/etl/database.py:107-150` (baris indikator), `:180-215` (baris nilai), `muat_dataset`
- Modify: `scripts/ekspor_seed_indikator.py` (`baca_indikator_dan_metadata`, `baca_nilai`)
- Regenerate: `backend/app/data/indikator_seed.json`
- Test: `tests/etl/test_database.py`, `tests/unit/test_ekspor_seed_indikator.py`, `tests/integrasi/test_indikator_seed_json.py`

**Interfaces:**
- Consumes: Task 3 (`atribut_indikator`, `baris_nilai_berkala`), Task 2 (`upsert` tanpa label).
- Produces (repository, dipakai juga Task 5):
  - `repo_nilai.ambil_baris(session, *, id_indikator: str, wilayah_kode: str, tahun: int, jenis: str, periode: int | None) -> NilaiIndikator | None` — status apa pun
  - `repo_nilai.teks_tahunan_master(session, id_indikator: str) -> list[NilaiIndikator]` — realisasi tahunan master (tanpa `usulan_id`) yang hanya berisi teks
  - `repo_nilai.hapus(session, baris: NilaiIndikator) -> None`
  - `repo_nilai.hapus_teks_tahunan_master(session, *, id_indikator: str, wilayah_kode: str, tahun: int, jenis: str) -> int`

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `tests/etl/test_database.py`:

```python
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
```

Tambahkan ke `tests/unit/test_ekspor_seed_indikator.py` (fungsi `_wb_nilai` sudah ada di berkas itu):

```python
def test_baca_nilai_memecah_teks_multi_rilis_indikator_semesteran():
    wb = _wb_nilai([["IUP-028", "IUP", "Kelompok", "28", "TPT", "Realisasi", 2025, None, "3.9;3.85", "x"]])
    nilai = baca_nilai(wb, {("IUP", "28"): "IUP-028"})
    assert [(b["periode"], b["nilai"], b["nilai_teks"]) for b in nilai] == [(1, 3.9, None), (2, 3.85, None)]


def test_baca_nilai_tidak_memecah_teks_indikator_tahunan():
    wb = _wb_nilai([["IUP-012", "IUP", "Kelompok", "12", "Proporsi", "Target", 2045, None, "11,92 - 12,67", None]])
    nilai = baca_nilai(wb, {("IUP", "12"): "IUP-012"})
    assert [(b["periode"], b["nilai_teks"]) for b in nilai] == [(None, "11,92 - 12,67")]


def test_baca_indikator_membawa_atribut_periodisitas():
    baris = ["IUP-028", "IUP", "Kelompok", "Arah", "28", "TPT"] + [None] * 15
    indikator, _ = baca_indikator_dan_metadata(_wb_indikator([baris]))
    assert indikator[0]["satuan"] == "Persen (%)"
    assert indikator[0]["periodisitas"] == "SEMESTERAN"
    assert indikator[0]["bulan_rilis"] == [2, 8]
```

Di `tests/integrasi/test_indikator_seed_json.py`, ganti `test_tidak_ada_duplikat_kunci_nilai` dan tambahkan dua tes:

```python
def test_tidak_ada_duplikat_kunci_nilai():
    # `periode` ikut kunci alami: rilis semester satu tahun menempati dua baris.
    kunci = [(b["id_indikator"], b["tahun"], b["jenis"], b.get("periode")) for b in _muatan()["nilai_indikator"]]
    assert len(kunci) == len(set(kunci))


def test_seluruh_indikator_punya_satuan_dan_periodisitas():
    for baris in _muatan()["indikator"]:
        assert baris.get("satuan"), baris["id_indikator"]
        assert baris.get("periodisitas"), baris["id_indikator"]


def test_teks_multi_rilis_sudah_dipecah():
    muatan = _muatan()
    berkala = {b["id_indikator"] for b in muatan["indikator"] if b["periodisitas"] != "TAHUNAN"}
    assert not [b for b in muatan["nilai_indikator"] if b["id_indikator"] in berkala and ";" in (b["nilai_teks"] or "")]
    tpt_2025 = sorted(
        (b["periode"], b["nilai"])
        for b in muatan["nilai_indikator"]
        if (b["id_indikator"], b["tahun"], b["jenis"]) == ("IUP-028", 2025, "realisasi")
    )
    assert tpt_2025 == [(1, 3.9), (2, 3.85)]
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/etl/test_database.py tests/unit/test_ekspor_seed_indikator.py tests/integrasi/test_indikator_seed_json.py -q`
Expected: FAIL — kunci `periodisitas` tidak ada dan baris IUP-028 belum terpecah.

- [ ] **Step 3: Fungsi repository** — tambahkan di `backend/app/repositories/nilai.py` sebelum `semua_nilai_provinsi`:

```python
def ambil_baris(
    session: Session,
    *,
    id_indikator: str,
    wilayah_kode: str,
    tahun: int,
    jenis: str,
    periode: int | None,
) -> NilaiIndikator | None:
    """Satu baris pada kunci alaminya, status apa pun (untuk memeriksa asal usulnya)."""
    stmt = select(NilaiIndikator).where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.jenis == jenis,
        NilaiIndikator.periode.is_(None) if periode is None else NilaiIndikator.periode == periode,
    )
    return session.scalars(stmt).first()


def _teks_tahunan_master() -> Select:
    """Baris tahunan master yang hanya berisi teks — kandidat pemecahan per periode.

    `usulan_id IS NULL` adalah pagarnya: nilai hasil verifikasi operator tidak
    pernah disentuh jalur massal.
    """
    return select(NilaiIndikator).where(
        NilaiIndikator.periode.is_(None),
        NilaiIndikator.usulan_id.is_(None),
        NilaiIndikator.nilai.is_(None),
        NilaiIndikator.nilai_teks.is_not(None),
    )


def teks_tahunan_master(session: Session, id_indikator: str) -> list[NilaiIndikator]:
    stmt = _teks_tahunan_master().where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.jenis == JenisNilai.REALISASI,
    )
    return list(session.scalars(stmt.order_by(NilaiIndikator.wilayah_kode, NilaiIndikator.tahun)))


def hapus(session: Session, baris: NilaiIndikator) -> None:
    session.delete(baris)


def hapus_teks_tahunan_master(
    session: Session, *, id_indikator: str, wilayah_kode: str, tahun: int, jenis: str
) -> int:
    """Hapus sel teks multi-rilis yang barusan digantikan baris per periode."""
    stmt = _teks_tahunan_master().where(
        NilaiIndikator.id_indikator == id_indikator,
        NilaiIndikator.wilayah_kode == wilayah_kode,
        NilaiIndikator.tahun == tahun,
        NilaiIndikator.jenis == jenis,
    )
    baris = list(session.scalars(stmt))
    for satu in baris:
        hapus(session, satu)
    return len(baris)
```

- [ ] **Step 4: `src/etl/database.py`**

Tambah impor di kepala modul:

```python
from .config.atribut import atribut_indikator
from .transform.periode import baris_nilai_berkala
```

Tambah konstanta di bawah `STATUS_DISETUJUI`:

```python
# Kolom dari config/atribut_indikator.yaml, bukan dari workbook. Hanya mengisi
# yang masih kosong: koreksi admin lewat CRUD tidak boleh tertimpa setiap kali
# workbook diunggah ulang.
KOLOM_ISI_BILA_KOSONG = ("satuan", "periodisitas", "bulan_rilis")
```

Di `transformasi_sumber_database`, hapus baris `"satuan": None,` dari `kolom_indikator`, lalu sisipkan tepat sebelum komentar "Kunci makro hanya ikut bila terisi":

```python
        atribut = atribut_indikator().get(iid)
        if atribut is not None:
            kolom_indikator["satuan"] = atribut.satuan
            kolom_indikator["periodisitas"] = atribut.periodisitas
            kolom_indikator["bulan_rilis"] = list(atribut.bulan_rilis) if atribut.bulan_rilis else None
```

Di perulangan baris nilai, ganti `nilai.append({...})` menjadi:

```python
        dasar = {
            "id_indikator": iid,
            "wilayah_kode": KODE_PROVINSI,
            "tahun": tahun,
            "jenis": jenis,
            "periode": None,
            "nilai": nilai_angka,
            "nilai_teks": nilai_teks,
            "satuan_catatan": _teks(baris.get("Satuan/Catatan")),
            "sumber": _teks(isi.get("source")) or "dataset-database",
            "status_verifikasi": STATUS_DISETUJUI,
        }
        atribut = atribut_indikator().get(iid)
        pecahan = (
            baris_nilai_berkala(dasar, atribut.jumlah_periode)
            if atribut is not None and nilai_angka is None and jenis == "realisasi"
            else None
        )
        nilai.extend(pecahan or [dasar])
```

Di `muat_dataset`, ganti perulangan `for nama, nilai in kolom.items(): setattr(...)` untuk indikator menjadi:

```python
        for nama, nilai in kolom.items():
            if nama in KOLOM_ISI_BILA_KOSONG and (nilai is None or getattr(baris_indikator, nama) is not None):
                continue
            setattr(baris_indikator, nama, nilai)
```

dan perulangan nilai menjadi:

```python
    for kolom in data["nilai_indikator"]:
        kunci = (
            kolom["id_indikator"],
            kolom["wilayah_kode"],
            kolom["tahun"],
            kolom["jenis"],
            kolom.get("periode"),
        )
        if lewati_nilai is not None and kunci in lewati_nilai:
            berubah["nilai_dilewati"] += 1
            continue
        if kolom.get("periode") is not None:
            ada = repo_nilai.ambil_baris(
                session,
                id_indikator=kolom["id_indikator"],
                wilayah_kode=kolom["wilayah_kode"],
                tahun=kolom["tahun"],
                jenis=kolom["jenis"],
                periode=kolom["periode"],
            )
            # Rilis periode hasil verifikasi operator tidak pernah ditimpa unggahan.
            if ada is not None and ada.usulan_id is not None:
                berubah["nilai_dilewati"] += 1
                continue
            repo_nilai.hapus_teks_tahunan_master(
                session,
                id_indikator=kolom["id_indikator"],
                wilayah_kode=kolom["wilayah_kode"],
                tahun=kolom["tahun"],
                jenis=kolom["jenis"],
            )
        repo_nilai.upsert(session, **kolom)
        berubah["nilai_indikator"] += 1
```

- [ ] **Step 5: `scripts/ekspor_seed_indikator.py`**

Tambah impor bersama impor `src` lain:

```python
from src.etl.config.atribut import atribut_indikator  # noqa: E402
from src.etl.transform.periode import baris_nilai_berkala  # noqa: E402
```

Di `baca_indikator_dan_metadata`, sebelum `indikator.append({...})` tambahkan `atribut = atribut_indikator().get(id_indikator)` dan tiga kunci di dict itu setelah `"kelompok_makro"`:

```python
                "satuan": atribut.satuan if atribut else None,
                "periodisitas": atribut.periodisitas if atribut else None,
                "bulan_rilis": list(atribut.bulan_rilis) if atribut and atribut.bulan_rilis else None,
```

Di `baca_nilai`, ganti `hasil.append({...})` menjadi:

```python
        dasar = {
            "id_indikator": id_indikator,
            "wilayah_kode": "65",
            "tahun": int(tahun),
            "jenis": jenis,
            "periode": None,
            "nilai": parse_angka(sel(baris, "Nilai (Angka)")),
            "nilai_teks": clean_text(sel(baris, "Nilai (Teks Asli)")),
            "satuan_catatan": clean_text(sel(baris, "Satuan/Catatan")),
            "sumber": "seed_awal:BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx",
        }
        atribut = atribut_indikator().get(id_indikator)
        pecahan = (
            baris_nilai_berkala(dasar, atribut.jumlah_periode)
            if atribut is not None and dasar["nilai"] is None and jenis == "realisasi"
            else None
        )
        hasil.extend(pecahan or [dasar])
```

- [ ] **Step 6: Jalankan tes unit/ETL**

Run: `.venv-sebatik/bin/python -m pytest tests/etl/test_database.py tests/unit/test_ekspor_seed_indikator.py -q`
Expected: PASS.

- [ ] **Step 7: Bangkitkan ulang fixture seed dan periksa diff-nya**

Run: `.venv-sebatik/bin/python scripts/ekspor_seed_indikator.py data/raw/BASIS_DATA_INDIKATOR_ISV-IUP_KALTARA.xlsx backend/app/data/indikator_seed.json`

Lalu jalankan pemeriksa berikut (scratchpad, tidak di-commit):

```python
# periksa_seed.py — perubahan fixture harus terbatas pada atribut baru dan pecahan TPT
import json
import subprocess

lama = json.loads(subprocess.run(["git", "show", "HEAD:backend/app/data/indikator_seed.json"],
                                 capture_output=True, text=True, check=True).stdout)
baru = json.load(open("backend/app/data/indikator_seed.json", encoding="utf-8"))
KUNCI_BARU = {"satuan", "periodisitas", "bulan_rilis"}
buang = lambda b: {k: v for k, v in b.items() if k not in KUNCI_BARU}
assert [buang(b) for b in lama["indikator"]] == [buang(b) for b in baru["indikator"]], "indikator berubah"
assert lama["metadata_indikator"] == baru["metadata_indikator"], "metadata berubah"
kunci = lambda b: (b["id_indikator"], b["tahun"], b["jenis"], b.get("periode"))
hilang = {kunci(b) for b in lama["nilai_indikator"]} - {kunci(b) for b in baru["nilai_indikator"]}
muncul = {kunci(b) for b in baru["nilai_indikator"]} - {kunci(b) for b in lama["nilai_indikator"]}
print("hilang:", sorted(hilang))
print("muncul:", sorted(muncul))
assert all(k[0] == "IUP-028" and k[3] is None for k in hilang), "baris lain ikut hilang"
assert all(k[0] == "IUP-028" and k[3] in (1, 2) for k in muncul), "baris lain ikut muncul"
print("OK")
```

Run: `.venv-sebatik/bin/python <scratchpad>/periksa_seed.py`
Expected: `hilang` = lima kunci IUP-028 realisasi 2021–2025 periode None; `muncul` = sepuluh kunci IUP-028 periode 1/2; `OK`.
Bila assert gagal (workbook di `data/raw` berbeda dari fixture ter-commit): **berhenti**, kembalikan fixture dengan `git checkout -- backend/app/data/indikator_seed.json`, dan laporkan perbedaannya ke user. Jangan menyunting fixture dengan tangan.

- [ ] **Step 8: Jalankan seluruh backend**

Run: `.venv-sebatik/bin/python -m pytest -q && .venv-sebatik/bin/python -m ruff check . && .venv-sebatik/bin/python -m mypy backend src`
Expected: PASS.

- [ ] **Step 9: Commit** (hanya bila diizinkan)

```bash
git add backend/app/repositories/nilai.py src/etl/database.py scripts/ekspor_seed_indikator.py backend/app/data/indikator_seed.json tests
git commit -m "feat: seed dan unggahan workbook membawa satuan, periodisitas, dan rilis per periode"
```

---

### Task 5: CLI `perbarui-periode-satuan` untuk pemasangan lama

**Files:**
- Modify: `backend/app/cli.py`
- Test: `tests/integrasi/test_cli_periode.py`

**Interfaces:**
- Consumes: Task 4 (`repo_nilai.teks_tahunan_master`, `ambil_baris`, `hapus`, `upsert`), Task 3 (`pecah_nilai_berkala`), Task 1 (`JUMLAH_PERIODE`, `Periodisitas`).
- Produces: `cli.perbarui_periode_satuan(session, berkas: Path = BERKAS_SEED_INDIKATOR) -> HasilPerbaruiPeriode` dengan `HasilPerbaruiPeriode(atribut_diisi: int, nilai_dipecah: int, tidak_cocok: list[str])`; subperintah `perbarui-periode-satuan`.

- [ ] **Step 1: Tulis tes yang gagal** — `tests/integrasi/test_cli_periode.py`

```python
"""`cli perbarui-periode-satuan`: idempoten, tidak menimpa admin, tidak menyentuh usulan."""

from __future__ import annotations

import json

import pytest

from backend.app.cli import perbarui_periode_satuan
from backend.app.models import Indikator, NilaiIndikator, Peran, Pengguna, StatusVerifikasi, UsulanNilai
from backend.app.repositories import nilai as repo_nilai


@pytest.fixture
def berkas_seed(tmp_path):
    berkas = tmp_path / "seed.json"
    berkas.write_text(
        json.dumps(
            {
                "indikator": [
                    {"id_indikator": "IUP-028", "satuan": "Persen (%)", "periodisitas": "SEMESTERAN", "bulan_rilis": [2, 8]},
                    {"id_indikator": "ISV-001", "satuan": "Juta Rupiah", "periodisitas": "TAHUNAN", "bulan_rilis": None},
                ]
            }
        ),
        encoding="utf-8",
    )
    return berkas


@pytest.fixture
def data_lama(session):
    session.add_all(
        [
            Indikator(id_indikator="IUP-028", kategori="IUP", nomor=28, nama_indikator="TPT"),
            Indikator(id_indikator="ISV-001", kategori="ISV", nomor=1, nama_indikator="PDRB", satuan="Rp Admin"),
        ]
    )
    session.flush()
    for tahun, teks in ((2023, "4.10;4.01;9"), (2024, "4.01;3.9"), (2025, "3.9;3.85")):
        repo_nilai.upsert(
            session, id_indikator="IUP-028", wilayah_kode="65", tahun=tahun, jenis="realisasi", nilai_teks=teks
        )
    session.flush()


def _tpt(session, tahun):
    return (
        session.query(NilaiIndikator)
        .filter_by(id_indikator="IUP-028", tahun=tahun)
        .order_by(NilaiIndikator.periode.nullsfirst())
        .all()
    )


def test_mengisi_atribut_kosong_tanpa_menimpa_admin(session, berkas_seed, data_lama):
    hasil = perbarui_periode_satuan(session, berkas_seed)

    tpt = session.get(Indikator, "IUP-028")
    assert (tpt.satuan, tpt.periodisitas, tpt.bulan_rilis) == ("Persen (%)", "SEMESTERAN", [2, 8])
    assert session.get(Indikator, "ISV-001").satuan == "Rp Admin"
    assert hasil.atribut_diisi == 4  # tiga kolom IUP-028 + periodisitas ISV-001


def test_memecah_teks_multi_rilis_dan_melaporkan_yang_tidak_cocok(session, berkas_seed, data_lama):
    hasil = perbarui_periode_satuan(session, berkas_seed)

    assert [(b.periode, b.nilai) for b in _tpt(session, 2025)] == [(1, 3.9), (2, 3.85)]
    assert [(b.periode, b.nilai) for b in _tpt(session, 2024)] == [(1, 4.01), (2, 3.9)]
    # Tiga angka untuk dua semester: dibiarkan, tidak ditebak.
    assert [(b.periode, b.nilai_teks) for b in _tpt(session, 2023)] == [(None, "4.10;4.01;9")]
    assert hasil.nilai_dipecah == 2
    assert len(hasil.tidak_cocok) == 1 and "2023" in hasil.tidak_cocok[0]


def test_menjalankan_ulang_tidak_mengubah_apa_pun(session, berkas_seed, data_lama):
    perbarui_periode_satuan(session, berkas_seed)
    kedua = perbarui_periode_satuan(session, berkas_seed)
    assert (kedua.atribut_diisi, kedua.nilai_dipecah) == (0, 0)
    assert len(_tpt(session, 2025)) == 2


def test_rilis_hasil_verifikasi_tidak_ditimpa(session, berkas_seed, data_lama):
    operator = Pengguna(username="op.uji", nama="Operator Uji", password_hash="x", peran=Peran.OPERATOR, wilayah_kode="65")
    session.add(operator)
    session.flush()
    usulan = UsulanNilai(
        id_indikator="IUP-028",
        wilayah_kode="65",
        tahun=2025,
        jenis="realisasi",
        periode=2,
        nilai=3.8,
        sumber="BRS",
        pengusul_id=operator.id,
        status=StatusVerifikasi.DISETUJUI,
    )
    session.add(usulan)
    session.flush()
    repo_nilai.upsert(
        session, id_indikator="IUP-028", wilayah_kode="65", tahun=2025, jenis="realisasi", periode=2, nilai=3.8,
        usulan_id=usulan.id,
    )
    session.flush()

    perbarui_periode_satuan(session, berkas_seed)

    assert [(b.periode, b.nilai, b.usulan_id) for b in _tpt(session, 2025)] == [(1, 3.9, None), (2, 3.8, usulan.id)]
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/integrasi/test_cli_periode.py -q`
Expected: FAIL — `ImportError: cannot import name 'perbarui_periode_satuan'`.

- [ ] **Step 3: Implementasi** — di `backend/app/cli.py`:

Tambah impor: `from dataclasses import dataclass, field`, `JUMLAH_PERIODE, Periodisitas` pada impor `.models`, `from .repositories import nilai as repo_nilai`, dan `from src.etl.transform.periode import pecah_nilai_berkala`.

Sisipkan setelah `perintah_perbarui_klasifikasi`:

```python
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
        for kolom in KOLOM_ATRIBUT_PERIODE:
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
```

Di `main()`, tambahkan subparser dan cabangnya:

```python
    sub.add_parser(
        "perbarui-periode-satuan",
        help="isi satuan/periodisitas yang kosong dan pecah nilai teks multi-rilis per periode",
    )
```

```python
    if argumen.perintah == "perbarui-periode-satuan":
        return perintah_perbarui_periode_satuan()
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `.venv-sebatik/bin/python -m pytest tests/integrasi/test_cli_periode.py tests/integrasi/test_cli.py -q && .venv-sebatik/bin/python -m ruff check backend/app/cli.py && .venv-sebatik/bin/python -m mypy backend/app/cli.py`
Expected: PASS.

- [ ] **Step 5: Commit** (hanya bila diizinkan)

```bash
git add backend/app/cli.py tests/integrasi/test_cli_periode.py
git commit -m "feat: perintah perbarui-periode-satuan untuk pemasangan lama"
```

---

### Task 6: CRUD admin — periodisitas dan bulan rilis

**Files:**
- Modify: `backend/app/schemas/indikator.py` (`IndikatorFormDasar`, `IndikatorAdminRingkas`)
- Modify: `backend/app/services/indikator.py` (`FIELD_INDIKATOR_EDITABLE`, `_pisahkan_field`, `_ringkas_admin`, fungsi baru)
- Modify: `backend/app/routers/admin.py` (`buat_indikator_admin`, `perbarui_indikator_admin`)
- Test: `tests/api/test_admin_indikator.py`

**Interfaces:**
- Consumes: Task 1 (`baca_bulan_rilis`, `periksa_atribut_periode`).
- Produces: `svc_indikator.periksa_periode_form(form: IndikatorFormDasar) -> Penolakan | None`; field form `periodisitas: str | None`, `bulan_rilis: str | None` ("3,9"); respons admin `periodisitas: str | None`, `bulan_rilis: list[int] | None`.

- [ ] **Step 1: Tulis tes yang gagal** — sisipkan di `tests/api/test_admin_indikator.py` tepat **setelah** `test_perbarui_kategori_tidak_konsisten_ditolak_422` (berkas ini berurutan; ISV-999 masih ada di titik itu):

```python
def test_perbarui_periodisitas_dan_bulan_rilis(client, auth):
    response = client.put(
        "/api/v1/admin/indikator/ISV-999",
        data={
            "kategori": "ISV",
            "nomor": 999,
            "nama_indikator": "Indikator Uji CRUD (Direvisi)",
            "periodisitas": "SEMESTERAN",
            "bulan_rilis": "3,9",
        },
        headers=auth,
    )
    assert response.status_code == 200, response.text
    body = client.get("/api/v1/admin/indikator/ISV-999", headers=auth).json()
    assert (body["periodisitas"], body["bulan_rilis"]) == ("SEMESTERAN", [3, 9])


def test_bulan_rilis_kosong_berarti_label_urutan(client, auth):
    response = client.put(
        "/api/v1/admin/indikator/ISV-999",
        data={"kategori": "ISV", "nomor": 999, "nama_indikator": "X", "periodisitas": "SEMESTERAN", "bulan_rilis": ""},
        headers=auth,
    )
    assert response.status_code == 200, response.text
    assert client.get("/api/v1/admin/indikator/ISV-999", headers=auth).json()["bulan_rilis"] is None


def test_bulan_rilis_tidak_cocok_ditolak_422(client, auth):
    response = client.put(
        "/api/v1/admin/indikator/ISV-999",
        data={"kategori": "ISV", "nomor": 999, "nama_indikator": "X", "periodisitas": "SEMESTERAN", "bulan_rilis": "3"},
        headers=auth,
    )
    assert response.status_code == 422
    assert "2 bulan rilis" in response.json()["detail"]


def test_periodisitas_asing_ditolak_422(client, auth):
    response = client.put(
        "/api/v1/admin/indikator/ISV-999",
        data={"kategori": "ISV", "nomor": 999, "nama_indikator": "X", "periodisitas": "HARIAN"},
        headers=auth,
    )
    assert response.status_code == 422
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/api/test_admin_indikator.py -q`
Expected: FAIL — `KeyError: 'periodisitas'` pada respons detail, dan PUT `HARIAN` lolos dengan 200.

- [ ] **Step 3: Skema** — di `IndikatorFormDasar` setelah `satuan: str | None = None`:

```python
    periodisitas: str | None = None
    # Dikirim form sebagai "3,9"; diurai services.periode.baca_bulan_rilis.
    bulan_rilis: str | None = None
```

Di `IndikatorAdminRingkas` setelah `satuan: str | None = None`:

```python
    periodisitas: str | None = None
    bulan_rilis: list[int] | None = None
```

- [ ] **Step 4: Service** — di `backend/app/services/indikator.py` (impor `from . import periode as svc_periode`):
  - Tambahkan `"periodisitas",` dan `"bulan_rilis",` ke `FIELD_INDIKATOR_EDITABLE` setelah `"satuan",`.
  - Di `_pisahkan_field`, sebelum `return`:

```python
    # Form membawa bulan rilis sebagai teks "3,9"; kolomnya JSON berisi daftar.
    # Validasinya sudah dijalankan router lewat periksa_periode_form.
    bulan = svc_periode.baca_bulan_rilis(indikator_fields["bulan_rilis"])
    indikator_fields["bulan_rilis"] = bulan if isinstance(bulan, list) else None
```

  - Di `_ringkas_admin`, setelah `"satuan": indikator.satuan,` tambahkan `"periodisitas": indikator.periodisitas,` dan `"bulan_rilis": indikator.bulan_rilis,`.
  - Tambahkan setelah `periksa_konfirmasi_penghapusan`:

```python
def periksa_periode_form(form: IndikatorFormDasar) -> Penolakan | None:
    """Periodisitas dan bulan rilis dari form admin, dengan aturan yang sama seperti seed."""
    bulan = svc_periode.baca_bulan_rilis(form.bulan_rilis)
    if isinstance(bulan, Penolakan):
        return bulan
    return svc_periode.periksa_atribut_periode(periodisitas=_kosong_jadi_none(form.periodisitas), bulan_rilis=bulan)
```

- [ ] **Step 5: Router** — di `buat_indikator_admin` dan `perbarui_indikator_admin`, tambahkan tepat setelah blok `periksa_pilihan_klasifikasi`:

```python
    penolakan = svc_indikator.periksa_periode_form(form)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
```

- [ ] **Step 6: Jalankan tes, pastikan lulus**

Run: `.venv-sebatik/bin/python -m pytest tests/api tests/unit/test_arsitektur.py -q`
Expected: PASS.

- [ ] **Step 7: Commit** (hanya bila diizinkan)

```bash
git add backend/app/schemas/indikator.py backend/app/services/indikator.py backend/app/routers/admin.py tests/api/test_admin_indikator.py
git commit -m "feat: admin dapat mengatur periodisitas dan bulan rilis indikator"
```

---

### Task 7: Usulan operator divalidasi per indikator; katalog membawa pilihan periode

**Files:**
- Modify: `backend/app/services/periode.py` (tambah `periksa_periode_indikator`)
- Modify: `backend/app/services/verifikasi.py:148-172` (`PERIODE_SAH`, pesan `baca_periode`)
- Modify: `backend/app/routers/usulan.py:50-65`
- Modify: `backend/app/schemas/explorer.py` (`PilihanPeriode`, `IndikatorRingkas`), `backend/app/services/explorer.py:27-36`
- Modify: `backend/app/services/ekspor.py:189-199`
- Test: `tests/api/test_usulan_periode.py`, `tests/unit/test_services_analitik.py`

**Interfaces:**
- Consumes: Task 1 (`periksa_periode`, `pilihan_periode`), Task 2 (`label_baris`), Task 2 benih API (ISV-002 SEMESTERAN [3, 9]).
- Produces:
  - `periode.periksa_periode_indikator(indikator: Indikator, *, jenis: str, periode: int | None) -> Penolakan | None`
  - Katalog `/api/v1/capaian-explorer` → `indikator[]` membawa `periodisitas`, `bulan_rilis`, `pilihan_periode: [{periode: int, label: str}]` (dipakai Task 11)

- [ ] **Step 1: Tulis tes yang gagal** — `tests/api/test_usulan_periode.py`

```python
"""Usulan operator: periode diperiksa terhadap periodisitas indikatornya.

Benih: ISV-001 tahunan; ISV-002 "Tingkat kemiskinan" SEMESTERAN [3, 9].
"""

from __future__ import annotations

BUKTI = {"bukti": ("bukti.pdf", b"%PDF-1.1\n%", "application/pdf")}


def _kirim(client, auth_operator, **ubah):
    data = {"id_indikator": "ISV-002", "tahun": "2024", "jenis": "realisasi", "nilai": "7.1", "sumber": "BRS"}
    return client.post("/api/v1/admin/usulan", headers=auth_operator, data={**data, **ubah}, files=BUKTI)


def test_realisasi_semesteran_dengan_periode_diterima(client, auth_operator):
    assert _kirim(client, auth_operator, periode="2").status_code == 200


def test_realisasi_semesteran_tanpa_periode_ditolak(client, auth_operator):
    response = _kirim(client, auth_operator, periode="")
    assert response.status_code == 422
    assert "Maret atau September" in response.json()["detail"]


def test_target_tidak_boleh_berperiode(client, auth_operator):
    assert _kirim(client, auth_operator, jenis="target", periode="1").status_code == 422


def test_periode_di_luar_rentang_ditolak(client, auth_operator):
    assert _kirim(client, auth_operator, periode="13").status_code == 422
    assert _kirim(client, auth_operator, periode="3").status_code == 422


def test_indikator_tahunan_menolak_periode(client, auth_operator):
    assert _kirim(client, auth_operator, id_indikator="ISV-001", periode="1").status_code == 422


def test_katalog_membawa_pilihan_periode(client):
    katalog = {x["id_indikator"]: x for x in client.get("/api/v1/capaian-explorer").json()["indikator"]}
    assert katalog["ISV-002"]["pilihan_periode"] == [
        {"periode": 1, "label": "Maret"},
        {"periode": 2, "label": "September"},
    ]
    assert katalog["ISV-001"]["pilihan_periode"] == []
    assert katalog["ISV-002"]["periodisitas"] == "SEMESTERAN"
```

Di `tests/unit/test_services_analitik.py`, ganti `test_periode_sah` menjadi:

```python
def test_periode_sah():
    assert svc_verifikasi.periode_sah(None) is True
    assert svc_verifikasi.periode_sah(12) is True
    assert svc_verifikasi.periode_sah(13) is False
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/api/test_usulan_periode.py tests/unit/test_services_analitik.py -q`
Expected: FAIL — usulan tanpa periode diterima (200) dan `pilihan_periode` tidak ada.

- [ ] **Step 3: Service** — tambahkan ke `backend/app/services/periode.py`:

```python
def periksa_periode_indikator(indikator: Indikator, *, jenis: str, periode: int | None) -> Penolakan | None:
    return periksa_periode(
        nama_indikator=indikator.nama_indikator,
        periodisitas=indikator.periodisitas,
        bulan_rilis=indikator.bulan_rilis,
        jenis=jenis,
        periode=periode,
    )
```

Di `backend/app/services/verifikasi.py`: ganti `PERIODE_SAH = (None, 1, 2, 3, 4)` menjadi

```python
# Urutan periode di dalam periodisitas indikator; kecocokannya dengan indikator
# tertentu diperiksa services.periode.periksa_periode_indikator.
PERIODE_SAH = (None, *range(1, 13))
```

dan kedua pesan `"Periode semester harus 1, 2, 3, atau 4"` di `baca_periode` menjadi `"Periode harus berupa urutan 1–12"`.

- [ ] **Step 4: Router usulan** — di `kirim_usulan`, ganti

```python
    if not repo_indikator.ada(session, id_indikator):
        raise HTTPException(404, "Indikator tidak ditemukan")
```

menjadi

```python
    indikator = repo_indikator.ambil(session, id_indikator)
    if indikator is None:
        raise HTTPException(404, "Indikator tidak ditemukan")
```

dan tepat setelah blok `periode_siap` (setelah `raise HTTPException(periode_siap.kode, ...)`):

```python
    penolakan = svc_periode.periksa_periode_indikator(indikator, jenis=jenis, periode=periode_siap)
    if penolakan:
        raise HTTPException(penolakan.kode, penolakan.pesan)
```

Tambahkan `from ..services import periode as svc_periode` di impor router.

- [ ] **Step 5: Katalog** — di `backend/app/schemas/explorer.py`, sebelum `IndikatorRingkas`:

```python
class PilihanPeriode(BaseModel):
    periode: int
    label: str
```

dan tambahkan ke `IndikatorRingkas`:

```python
    periodisitas: str | None = None
    bulan_rilis: list[int] | None = None
    pilihan_periode: list[PilihanPeriode] = []
```

Di `backend/app/services/explorer.py` (impor `from . import periode as svc_periode`), ganti `_ringkas`:

```python
def _ringkas(item: Indikator) -> dict[str, Any]:
    return {
        "id_indikator": item.id_indikator,
        "kategori": item.kategori,
        "kelompok": item.kelompok,
        "arah_pembangunan": item.arah_pembangunan,
        "kode_indikator": item.kode_indikator,
        "nama_indikator": item.nama_indikator,
        "satuan": item.satuan,
        "periodisitas": item.periodisitas,
        "bulan_rilis": item.bulan_rilis,
        # Label pilihan dirakit di server supaya aturan satu-bentuk ("Maret",
        # bukan "Semester 1 (Maret)") tidak ditulis ulang di frontend.
        "pilihan_periode": [
            {"periode": urutan, "label": nama}
            for urutan, nama in svc_periode.pilihan_periode(periodisitas=item.periodisitas, bulan_rilis=item.bulan_rilis)
        ],
    }
```

- [ ] **Step 6: Ekspor** — di `backend/app/services/ekspor.py`, pada dict `tabel_nilai` setelah `"periode": baris.periode,` tambahkan `"label_periode": svc_periode.label_baris(item, baris),` (impor `from . import periode as svc_periode`).

- [ ] **Step 7: Jalankan tes, pastikan lulus**

Run: `.venv-sebatik/bin/python -m pytest tests/api tests/unit -q`
Expected: PASS, termasuk `test_operator_kirim_usulan_tahunan_periode_kosong` (ISV-001 tahunan) dan `test_kontrak_openapi.py` (skema `PilihanPeriode` bernama).

- [ ] **Step 8: Commit** (hanya bila diizinkan)

```bash
git add backend/app/services/periode.py backend/app/services/verifikasi.py backend/app/routers/usulan.py backend/app/schemas/explorer.py backend/app/services/explorer.py backend/app/services/ekspor.py tests/api/test_usulan_periode.py tests/unit/test_services_analitik.py
git commit -m "feat: usulan divalidasi terhadap periodisitas indikator; katalog membawa pilihan periode"
```

---

### Task 8: Kartu beranda dan Insight — rilis terbaru dengan pembanding periode sama tahun lalu

**Files:**
- Modify: `backend/app/services/periode.py` (tambah `cari_pembanding`, `label_pembanding`)
- Modify: `backend/app/services/beranda.py:39-71` (`_kartu_makro`)
- Modify: `backend/app/services/insight.py:25-66` (`_kartu`)
- Modify: `backend/app/schemas/beranda.py` (`IndikatorMakro`), `backend/app/schemas/insight.py` (`KartuInsight`)
- Test: `tests/unit/test_periode.py`, `tests/api/test_beranda_periode.py`, `tests/api/test_kontrak.py:74-83`

**Interfaces:**
- Consumes: Task 2 (`label_baris`, `tahun_asal`), `repo_nilai.seri`, `repo_nilai.seri_lengkap`.
- Produces:
  - `periode.cari_pembanding(semua: Sequence[NilaiIndikator], sekarang: NilaiIndikator) -> NilaiIndikator | None`
  - `periode.label_pembanding(indikator: Indikator, sekarang: NilaiIndikator) -> str`
  - Field respons `pembanding_label: str | None` pada `IndikatorMakro` dan `KartuInsight` (dipakai Task 9–10)

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke `tests/unit/test_periode.py`:

```python
def _nilai(tahun, periode, angka=1.0, jenis="realisasi"):
    return NilaiIndikator(id_indikator="IUP-028", wilayah_kode="65", tahun=tahun, jenis=jenis, periode=periode, nilai=angka)


def test_pembanding_adalah_periode_sama_tahun_lalu():
    semua = [_nilai(2024, 1, 4.01), _nilai(2024, 2, 3.9), _nilai(2025, 1, 3.9), _nilai(2025, 2, 3.85)]
    assert svc.cari_pembanding(semua, semua[3]) is semua[1]
    assert svc.cari_pembanding(semua, semua[2]) is semua[0]


def test_pembanding_tidak_lintas_bentuk():
    """Rilis Agustus tidak dibandingkan dengan angka tahunan tahun lalu."""
    semua = [_nilai(2024, None, 4.0), _nilai(2025, 2, 3.85)]
    assert svc.cari_pembanding(semua, semua[1]) is None
    tahunan = [_nilai(2024, None, 4.0), _nilai(2025, None, 3.9)]
    assert svc.cari_pembanding(tahunan, tahunan[1]) is tahunan[0]


def test_label_pembanding_menyebut_periode_yang_diharapkan():
    assert svc.label_pembanding(_tpt(), _nilai(2025, 2)) == "Agustus 2024"
```

`tests/api/test_beranda_periode.py`:

```python
"""Isi kartu beranda/Insight untuk indikator berkala (benih: ISV-002 SEMESTERAN [3, 9]).

ISV-002 punya realisasi tahunan 2021–2025 dan satu rilis September 2025 (6,5);
ISV-001 tahunan murni (2024 = 103, 2025 = 104).
"""

from __future__ import annotations


def _makro(client):
    return {x["id_indikator"]: x for x in client.get("/api/v1/beranda?tahun=2025").json()["indikator_makro"]}


def test_kartu_memakai_rilis_terbaru_dengan_label_bulan(client):
    kemiskinan = _makro(client)["ISV-002"]
    assert kemiskinan["nilai"] == 6.5
    assert kemiskinan["label_periode"] == "September 2025"


def test_pembanding_periode_sama_yang_belum_ada_tidak_diganti_angka_tahunan(client):
    kemiskinan = _makro(client)["ISV-002"]
    assert kemiskinan["pembanding_label"] == "September 2024"
    assert kemiskinan["perubahan"] is None
    assert kemiskinan["arah_perubahan"] == "TIDAK_ADA_DATA"


def test_indikator_tahunan_dibandingkan_dengan_tahun_lalu(client):
    pdrb = _makro(client)["ISV-001"]
    assert (pdrb["label_periode"], pdrb["pembanding_label"]) == ("2025", "2024")
    assert pdrb["perubahan"] == 1.0


def test_kartu_insight_memakai_label_dan_pembanding_yang_sama(client):
    kartu = {x["id_indikator"]: x for x in client.get("/api/v1/insight").json()["indikator_makro"]}
    assert kartu["ISV-002"]["label_periode"] == "September 2025"
    assert kartu["ISV-002"]["pembanding_label"] == "September 2024"
    assert kartu["ISV-002"]["perubahan"] is None
```

Di `tests/api/test_kontrak.py` `test_beranda_provinsi`, tambahkan `"pembanding_label",` dan `"label_periode",` ke himpunan kunci `makro` — kontrak bertambah field aditif untuk teks "vs Agustus 2024" di kartu.

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `.venv-sebatik/bin/python -m pytest tests/unit/test_periode.py tests/api/test_beranda_periode.py tests/api/test_kontrak.py -q`
Expected: FAIL — `cari_pembanding` belum ada dan `pembanding_label` tidak ada di respons.

- [ ] **Step 3: Service periode** — tambahkan ke `backend/app/services/periode.py`:

```python
def cari_pembanding(semua: Sequence[NilaiIndikator], sekarang: NilaiIndikator) -> NilaiIndikator | None:
    """Baris periode yang sama pada tahun sebelumnya (Agustus 2025 -> Agustus 2024).

    Tidak pernah membandingkan lintas bentuk — rilis Agustus tidak dibandingkan
    dengan angka tahunan — karena selisih semacam itu bercampur efek musiman.
    """
    return next(
        (
            baris
            for baris in semua
            if baris.jenis == sekarang.jenis and baris.tahun == sekarang.tahun - 1 and baris.periode == sekarang.periode
        ),
        None,
    )


def label_pembanding(indikator: Indikator, sekarang: NilaiIndikator) -> str:
    """Label periode pembanding yang DIHARAPKAN, ada datanya ataupun tidak.

    Frontend memakainya untuk "vs Agustus 2024" maupun "Pembanding Agustus 2024
    belum tersedia"; ketiadaan datanya ditandai `perubahan` yang null.
    """
    return label(
        periodisitas=indikator.periodisitas,
        bulan_rilis=indikator.bulan_rilis,
        periode=sekarang.periode,
        tahun=sekarang.tahun - 1,
    )
```

- [ ] **Step 4: Beranda** — ganti `_kartu_makro` di `backend/app/services/beranda.py`:

```python
def _kartu_makro(session: Session, indikator: Indikator, wilayah_kode: str, tahun: int) -> dict[str, Any]:
    iid = indikator.id_indikator
    seri = repo_nilai.seri(session, iid, wilayah_kode)
    sekarang = next((x for x in seri if x.tahun == tahun and x.jenis == JenisNilai.REALISASI), None)
    target = next((x for x in seri if x.tahun == tahun and x.jenis == JenisNilai.TARGET), None)

    # Pembanding hanya untuk angka yang benar-benar teramati tahun itu: baris
    # pengisi celah meminjam angka tahun lain, jadi selisihnya tidak bermakna.
    teramati = sekarang is not None and sekarang.tahun_asal == sekarang.tahun
    pembanding = (
        svc_periode.cari_pembanding(repo_nilai.seri_lengkap(session, iid, wilayah_kode), sekarang)
        if sekarang is not None and teramati
        else None
    )
    angka_sekarang = svc_nilai.angka_terakhir(sekarang.nilai, sekarang.nilai_teks) if sekarang else None
    angka_pembanding = svc_nilai.angka_terakhir(pembanding.nilai, pembanding.nilai_teks) if pembanding else None
    return {
        "id_indikator": iid,
        "nama_indikator": indikator.nama_indikator,
        "arah_pembangunan": indikator.arah_pembangunan,
        "kode_indikator": indikator.kode_indikator,
        "satuan": indikator.satuan,
        "tahun": tahun,
        "nilai": sekarang.nilai if sekarang else None,
        "nilai_teks": sekarang.nilai_teks if sekarang else None,
        "target": target.nilai if target else None,
        "target_teks": target.nilai_teks if target else None,
        "perubahan": svc_nilai.selisih(angka_sekarang, angka_pembanding),
        "arah_perubahan": svc_nilai.arah_perubahan(angka_sekarang, angka_pembanding),
        "label_periode": svc_periode.label_baris(indikator, sekarang) if sekarang else None,
        "pembanding_label": svc_periode.label_pembanding(indikator, sekarang)
        if sekarang is not None and teramati
        else None,
        "keterangan": PESAN_TANPA_DATA if not sekarang else sekarang.satuan_catatan,
    }
```

- [ ] **Step 5: Insight** — ganti `_kartu` di `backend/app/services/insight.py`:

```python
def _kartu(session: Session, indikator: Any, wilayah_kode: str, tahun_sistem: int) -> tuple[dict[str, Any], int | None]:
    iid = indikator.id_indikator
    realisasi = [
        baris
        for baris in repo_nilai.seri_lengkap(session, iid, wilayah_kode)
        if baris.jenis == JenisNilai.REALISASI
        and baris.tahun <= tahun_sistem
        and (baris.nilai is not None or baris.nilai_teks is not None)
    ]
    # Rilis paling akhir: tahun terbesar, lalu periode terbesar — rilis periodik
    # menang atas angka tahunan pada tahun yang sama, seperti di beranda.
    terakhir = max(realisasi, key=lambda baris: (baris.tahun, baris.periode or 0), default=None)
    pembanding = svc_periode.cari_pembanding(realisasi, terakhir) if terakhir else None
    angka_sekarang = svc_nilai.angka_terakhir(terakhir.nilai, terakhir.nilai_teks) if terakhir else None
    angka_pembanding = svc_nilai.angka_terakhir(pembanding.nilai, pembanding.nilai_teks) if pembanding else None
    kartu = {
        "id_indikator": iid,
        "kode_indikator": indikator.kode_indikator,
        "nama_indikator": indikator.nama_indikator,
        "kelompok": indikator.kelompok,
        "satuan": indikator.satuan,
        "sumber_data": indikator.sumber_data,
        "opd_pengampu": indikator.opd_pengampu,
        "tahun": terakhir.tahun if terakhir else None,
        "label_periode": svc_periode.label_baris(indikator, terakhir) if terakhir else None,
        "pembanding_label": svc_periode.label_pembanding(indikator, terakhir) if terakhir else None,
        "nilai": terakhir.nilai if terakhir else None,
        "nilai_teks": terakhir.nilai_teks if terakhir else None,
        "perubahan": svc_nilai.selisih(angka_sekarang, angka_pembanding),
        "status": "TERSEDIA" if terakhir else "BELUM_ADA_DATA",
    }
    return kartu, (terakhir.tahun if terakhir else None)
```

Jangan menghapus fungsi repository yang tidak lagi dipakai `_kartu` (`terakhir_terisi_termasuk_periode`, `sebelum_tahun`, `nilai_periode_terbaru`); pemakai lain dan tesnya tetap ada.

- [ ] **Step 6: Skema** — tambahkan `pembanding_label: str | None = None` ke `IndikatorMakro` (setelah `label_periode`) dan ke `KartuInsight` (setelah `label_periode`).

- [ ] **Step 7: Jalankan tes, pastikan lulus**

Run: `.venv-sebatik/bin/python -m pytest -q && .venv-sebatik/bin/python -m ruff check . && .venv-sebatik/bin/python -m mypy backend src`
Expected: PASS.

- [ ] **Step 8: Commit** (hanya bila diizinkan)

```bash
git add backend/app/services/periode.py backend/app/services/beranda.py backend/app/services/insight.py backend/app/schemas/beranda.py backend/app/schemas/insight.py tests
git commit -m "feat: kartu makro membandingkan rilis dengan periode yang sama tahun lalu

Kontrak beranda/Insight bertambah field aditif pembanding_label supaya kartu
dapat menulis 'vs Agustus 2024' atau menyatakan pembandingnya belum tersedia."
```

---

### Task 9: Frontend — satu aturan satuan di `lib/format.js`

**Files:**
- Modify: `frontend/src/lib/format.js:3-44`
- Test: `frontend/src/lib/format.test.js`

**Interfaces:**
- Consumes: bentuk respons Task 8 (`perubahan`, `pembanding_label`, `label_periode`, `satuan`, `keterangan`).
- Produces (dipakai Task 10–11):
  - `satuanRingkas(satuan) -> string` — `'%'`, `'poin'`, `''`, atau satuan dengan kata biasa dikecilkan
  - `keteranganSatuan(satuan) -> string` — `'Satuan: …'` atau `'Satuan belum ditetapkan'`
  - `labelPerubahan(selisih, satuan) -> string`
  - `keteranganKartu(item) -> string` — `'Satuan: Persen · Agustus 2025'`
  - `teksPerbandingan(item) -> string`
  - `valueLabel`, `valueParts`, `indicatorTitle`, `stripUnit` tetap diekspor dengan perilaku baru; `displayedUnit` dihapus

- [ ] **Step 1: Tulis tes yang gagal** — di `frontend/src/lib/format.test.js`, ubah impor menjadi

```js
import {
  dateText, enumeratedParts, growthTone, hasNumber, indicatorTitle, keteranganKartu, keteranganSatuan,
  labelPerubahan, satuanRingkas, softNumber, stripUnit, teksPerbandingan, valueLabel, valueTone,
} from './format'
```

ganti dua tes lama di `describe('valueLabel')`:

```js
  it('membaca indeks skala 0–100 sebagai poin', () => {
    expect(valueLabel(72, null, 'Indeks (0–100)')).toBe('72 poin')
  })

  it('memberi spasi untuk satuan lain dan mengecilkan kata biasa', () => {
    expect(valueLabel(12, null, 'Tahun')).toBe('12 tahun')
  })
```

dan tambahkan:

```js
describe('satuanRingkas', () => {
  it('meringkas persen dalam segala bentuknya', () => {
    for (const satuan of ['Persen (%)', 'Persen (%) y-on-y', 'Persen terhadap PDRB (%)', 'Persen RT (%)']) {
      expect(satuanRingkas(satuan)).toBe('%')
    }
  })

  it('hanya indeks 0–100 yang dibaca poin', () => {
    expect(satuanRingkas('Indeks (0–100)')).toBe('poin')
    expect(satuanRingkas('Indeks / Poin (0–100)')).toBe('poin')
    expect(satuanRingkas('Indeks (0–1)')).toBe('')
    expect(satuanRingkas('Indeks / Skor (0–300)')).toBe('')
  })

  it('mengecilkan kata biasa tetapi mempertahankan singkatan', () => {
    expect(satuanRingkas('Juta Rupiah')).toBe('juta rupiah')
    expect(satuanRingkas('SBM per Rp Milyar')).toBe('SBM per Rp milyar')
    expect(satuanRingkas('kWh/kapita/tahun')).toBe('kWh/kapita/tahun')
    expect(satuanRingkas(null)).toBe('')
  })
})

describe('keteranganSatuan', () => {
  it('menuliskan satuan lengkap tanpa simbol ganda', () => {
    expect(keteranganSatuan('Persen (%)')).toBe('Satuan: Persen')
    expect(keteranganSatuan('Persen (%) y-on-y')).toBe('Satuan: Persen, y-on-y')
    expect(keteranganSatuan('Persen terhadap PDRB (%)')).toBe('Satuan: Persen terhadap PDRB')
    expect(keteranganSatuan('Persen RT (%)')).toBe('Satuan: Persen rumah tangga')
    expect(keteranganSatuan('Indeks (0–1)')).toBe('Satuan: Indeks (0–1)')
    expect(keteranganSatuan('Juta Rupiah')).toBe('Satuan: Juta Rupiah')
  })

  it('menandai satuan yang belum ditetapkan', () => {
    expect(keteranganSatuan('')).toBe('Satuan belum ditetapkan')
  })
})

describe('labelPerubahan', () => {
  it('selisih persen ditulis poin persen', () => {
    expect(labelPerubahan(-0.05, 'Persen (%)')).toBe('0,05 poin persen')
  })

  it('indeks 0–100 ditulis poin, indeks lain tanpa akhiran', () => {
    expect(labelPerubahan(0.4, 'Indeks (0–100)')).toBe('0,40 poin')
    expect(labelPerubahan(0.01, 'Indeks (0–1)')).toBe('0,01')
    expect(labelPerubahan(3, 'Juta Rupiah')).toBe('3,00 juta rupiah')
  })
})

describe('keterangan kartu dan perbandingan', () => {
  const tpt = {satuan: 'Persen (%)', label_periode: 'Agustus 2025', pembanding_label: 'Agustus 2024'}

  it('menggabungkan satuan dan label periode', () => {
    expect(keteranganKartu(tpt)).toBe('Satuan: Persen · Agustus 2025')
    expect(keteranganKartu({satuan: 'Persen (%)', label_periode: null})).toBe('Satuan: Persen')
  })

  it('menulis pembanding periode yang sama', () => {
    expect(teksPerbandingan({...tpt, perubahan: -0.05})).toBe('0,05 poin persen vs Agustus 2024')
  })

  it('menyatakan pembanding yang belum ada, bukan diam', () => {
    expect(teksPerbandingan({...tpt, perubahan: null})).toBe('Pembanding Agustus 2024 belum tersedia')
  })

  it('jatuh ke keterangan server bila tidak ada pembanding sama sekali', () => {
    expect(teksPerbandingan({perubahan: null, pembanding_label: null, keterangan: 'Menggunakan nilai terdekat tahun 2023'}))
      .toBe('Menggunakan nilai terdekat tahun 2023')
    expect(teksPerbandingan({perubahan: null})).toBe('Perbandingan belum tersedia')
  })
})

describe('judul indikator', () => {
  it('membuang ekor periode dan ekor satuan dari judul kartu', () => {
    expect(stripUnit('Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka (Semester 1;Semester 2)'))
      .toBe('Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka')
    expect(stripUnit('PDRB per Kapita (Rp Juta)')).toBe('PDRB per Kapita')
    expect(stripUnit('Indeks Kerukunan (IKUB)')).toBe('Indeks Kerukunan (IKUB)')
  })

  it('judul detail memuat satuan lengkap termasuk indeks', () => {
    expect(indicatorTitle('Indeks Pembangunan Kebudayaan', 'Indeks (0–100)')).toBe('Indeks Pembangunan Kebudayaan (Indeks 0–100)')
    expect(indicatorTitle('Tingkat inflasi', 'Persen (%) y-on-y')).toBe('Tingkat inflasi (%)')
    expect(indicatorTitle('PDRB per Kapita (Rp Juta)', 'Juta Rupiah')).toBe('PDRB per Kapita (Rp Juta)')
  })
})
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd frontend && pnpm test -- src/lib/format.test.js`
Expected: FAIL — `satuanRingkas is not a function` (dan ekspektasi lama `'72'`).

- [ ] **Step 3: Implementasi** — di `frontend/src/lib/format.js`, ganti blok `displayedUnit` + `valueLabel` (baris 3–12), `valueParts` (23–25), `UNIT_TAIL`/`stripUnit` (27–32), dan `indicatorTitle` (34–44) dengan:

```js
/* Satu aturan satuan untuk kartu, tabel, tooltip, dan peta (spec 2026-09-11 §7.1).
   Indeks skala 0–100 dibaca "poin"; indeks skala lain dibiarkan tanpa akhiran
   karena "0,38 poin" untuk rasio gini justru menyesatkan — skalanya tertulis di
   baris keterangan. Kata biasa dikecilkan ("juta rupiah"), singkatan seperti
   SBM, Rp, dan kWh dibiarkan apa adanya. */
const INDEKS=/^indeks\b/i
const SKALA_SERATUS=/0\s*[–-]\s*100/
const kecilkanKata=satuan=>satuan.split(' ').map(kata=>/^[A-Z][a-z]{2,}$/.test(kata)?kata.toLowerCase():kata).join(' ')
export const satuanRingkas=satuan=>{
  if(!satuan)return ''
  if(/persen|%/i.test(satuan))return '%'
  if(INDEKS.test(satuan))return SKALA_SERATUS.test(satuan)?'poin':''
  return kecilkanKata(satuan)
}

const RINGKAS_KETERANGAN=[
  [/^Persen RT \(%\)$/,'Persen rumah tangga'],
  [/\s*\(%\)\s*y-on-y$/,', y-on-y'],
  [/\s*\(%\)$/,''],
]
export const keteranganSatuan=satuan=>{
  if(!satuan)return 'Satuan belum ditetapkan'
  return `Satuan: ${RINGKAS_KETERANGAN.reduce((teks,[pola,ganti])=>teks.replace(pola,ganti),satuan.trim())}`
}

export const valueLabel=(value,text,unit)=>{
  if(value===null||value===undefined)return text||'Belum tersedia'
  const suffix=satuanRingkas(unit)
  return `${fmt.format(value)}${suffix==='%'?'%':suffix?` ${suffix}`:''}`
}

/* Selisih dua angka persen adalah "poin persen", bukan persen: TPT turun dari
   3,90% ke 3,85% berarti turun 0,05 poin persen, bukan 0,05%. */
export const labelPerubahan=(selisih,satuan)=>{
  const angka=changeNumber.format(Math.abs(selisih))
  const ringkas=satuanRingkas(satuan)
  if(ringkas==='%')return `${angka} poin persen`
  return ringkas?`${angka} ${ringkas}`:angka
}

export const keteranganKartu=item=>[keteranganSatuan(item.satuan),item.label_periode].filter(Boolean).join(' · ')

/* Pembanding selalu periode yang sama tahun lalu (dipilih server). Bila datanya
   belum ada, kartu mengatakannya terang-terangan alih-alih diam atau diam-diam
   membandingkan dengan angka tahunan. */
export const teksPerbandingan=item=>{
  if(item.perubahan!==null&&item.perubahan!==undefined)
    return `${labelPerubahan(item.perubahan,item.satuan)} vs ${item.pembanding_label||'tahun sebelumnya'}`
  if(item.pembanding_label)return `Pembanding ${item.pembanding_label} belum tersedia`
  return item.keterangan||'Perbandingan belum tersedia'
}
```

```js
export const valueParts=(value,text,unit)=>value===null||value===undefined
  ?{number:text||'Belum tersedia',unit:''}
  :{number:fmt.format(value),unit:satuanRingkas(unit)}

/* Nama indikator kerap membawa ekor satuan — "(%)", "(Rp Juta)" — atau ekor
   periode — "(Semester 1;Semester 2)". Keduanya kini tampil di baris
   keterangan kartu, jadi dibuang dari judul. Akronim seperti "(IBEI)" tidak
   mengandung kata satuan/periode sehingga tetap utuh. Nama di data tidak
   diubah; unggah ulang workbook tidak mengembalikan masalahnya. */
const PERIOD_TAIL=/\s*\((?=[^()]*(?:semester|triwulan|bulanan))[^()]*\)\s*$/i
const UNIT_TAIL=/\s*\((?=[^()]*(?:%|persen|rupiah|juta|miliar|milyar|triliun|ribu|orang|jiwa|tahun|poin|skor|indeks|peringkat|per\s))[^()]*\)\s*$/i
export const stripUnit=name=>(name||'').trim().replace(PERIOD_TAIL,'').replace(UNIT_TAIL,'').trim()

/* Judul detail memikul satuan lengkap, termasuk indeks. Bila namanya sudah
   menyebut satuan, rumusan aslinya dipertahankan — "(% PDRB)" menyimpan
   keterangan yang tidak tertampung oleh "%" saja. */
export const indicatorTitle=(name,unit)=>{
  const bare=stripUnit(name)
  const asli=(name||'').trim().replace(PERIOD_TAIL,'').trim()
  if(bare!==asli)return asli
  if(!unit)return bare
  const suffix=satuanRingkas(unit)==='%'?'%':unit.replace(/\s*\(([^()]*)\)/,' $1').trim()
  return `${bare} (${suffix})`
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `cd frontend && pnpm test -- src/lib/format.test.js && pnpm lint`
Expected: PASS; lint bersih (tidak ada impor `displayedUnit` tersisa — `grep -rn displayedUnit src` kosong).

- [ ] **Step 5: Commit** (hanya bila diizinkan)

```bash
git add frontend/src/lib/format.js frontend/src/lib/format.test.js
git commit -m "feat: aturan satuan tunggal untuk kartu, tabel, tooltip, dan peta"
```

---

### Task 10: Frontend — kartu makro, sasaran visi, Insight, dan Explorer

**Files:**
- Modify: `frontend/src/components/home/MacroCards.jsx`
- Modify: `frontend/src/pages/HomePage.jsx:15,100`
- Modify: `frontend/src/pages/InsightPage.jsx:14,82-90`
- Modify: `frontend/src/pages/IndicatorExplorerPage.jsx:170`
- Test: `frontend/src/components/home/MacroCards.test.jsx` (baru)

**Interfaces:**
- Consumes: Task 9 (`keteranganKartu`, `keteranganSatuan`, `teksPerbandingan`, `stripUnit`, `valueParts`, `valueLabel`, `valueTone`).

- [ ] **Step 1: Tulis tes yang gagal** — `frontend/src/components/home/MacroCards.test.jsx`

```jsx
/* @vitest-environment jsdom */
import {afterEach, describe, expect, it, vi} from 'vitest'
import {createRoot} from 'react-dom/client'
import {act} from 'react'

// Rel korsel memakai timer putar-otomatis; yang diuji di sini isi kartunya.
vi.mock('./CardRail', () => ({CardRail: ({children}) => <div>{children}</div>}))

import {MacroCards} from './MacroCards'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root
let wadah

function render(element) {
  wadah = document.createElement('div')
  document.body.appendChild(wadah)
  root = createRoot(wadah)
  act(() => root.render(element))
  return wadah
}

afterEach(() => {
  if (root) act(() => root.unmount())
  wadah?.remove()
  root = undefined
})

const tpt = {
  id_indikator: 'IUP-028',
  kode_indikator: '28',
  nama_indikator: 'Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka (Semester 1;Semester 2)',
  satuan: 'Persen (%)',
  tahun: 2025,
  nilai: 3.85,
  nilai_teks: null,
  target: 3.69,
  target_teks: null,
  perubahan: -0.05,
  arah_perubahan: 'TURUN',
  label_periode: 'Agustus 2025',
  pembanding_label: 'Agustus 2024',
  keterangan: null,
}

describe('MacroCards', () => {
  it('menampilkan angka bersatuan, keterangan satuan-periode, dan pembanding', () => {
    render(<MacroCards items={[tpt]} loading={false} />)
    expect(wadah.textContent).toContain('3,85%')
    expect(wadah.textContent).toContain('Satuan: Persen · Agustus 2025')
    expect(wadah.textContent).toContain('0,05 poin persen vs Agustus 2024')
    expect(wadah.textContent).not.toContain('Semester 1;Semester 2')
  })

  it('menyatakan pembanding yang belum tersedia', () => {
    render(<MacroCards items={[{...tpt, perubahan: null, arah_perubahan: 'TIDAK_ADA_DATA'}]} loading={false} />)
    expect(wadah.textContent).toContain('Pembanding Agustus 2024 belum tersedia')
  })
})
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd frontend && pnpm test -- src/components/home/MacroCards.test.jsx`
Expected: FAIL — teks `Satuan: Persen · Agustus 2025` tidak ditemukan.

- [ ] **Step 3: `MacroCards.jsx`** — ganti impor format menjadi `import {keteranganKartu, stripUnit, teksPerbandingan, valueLabel, valueParts, valueTone} from '../../lib/format'`, lalu ganti isi `<a className="macro-card" …>` menjadi:

```jsx
        <div className="macro-head"><span>{stripUnit(x.nama_indikator)}</span><i>{x.kode_indikator}</i></div>
        <small className="macro-target">Target {x.tahun}: <b>{valueLabel(x.target,x.target_teks,x.satuan)}</b></small>
        <div className={`macro-value${valueTone(x.nilai)}`}>
          {nilai.number}
          {nilai.unit&&<span className={`macro-unit${nilai.unit==='%'?' is-symbol':''}`}>{nilai.unit==='%'?nilai.unit:` ${nilai.unit}`}</span>}
        </div>
        {/* Satuan lengkap dan periode rilis dibaca sebagai satu baris keterangan
            tepat di bawah angkanya — "Satuan: Persen · Agustus 2025". */}
        <small className="macro-period">{keteranganKartu(x)}</small>
        <div className="macro-change">
          <DeltaPill direction={up?'up':down?'down':'flat'}>{teksPerbandingan(x)}</DeltaPill>
        </div>
```

Perbarui komentar di atas `const nilai=…` menjadi: `/* Satuan ringkas menempel pada angka; satuan lengkap dan periode rilis ada di baris keterangan di bawahnya. Judul dilepas dari ekor satuan/periode supaya tidak mengulang keduanya. */`

- [ ] **Step 4: Kartu sasaran visi (`HomePage.jsx`)** — impor `keteranganKartu` dari `../lib/format` (baris 15), lalu ganti

```js
                        if (x.label_periode) catatan.push(x.label_periode);
```

menjadi

```js
                        catatan.push(keteranganKartu(x));
```

- [ ] **Step 5: Kartu Insight (`InsightPage.jsx`)** — tambahkan `keteranganSatuan, teksPerbandingan` ke impor format (baris 14). Ganti isi `<small className={growthTone(x.perubahan)}>…</small>` menjadi:

```jsx
            <small>{keteranganSatuan(x.satuan)}</small>
            <small className={growthTone(x.perubahan)}>
              {x.perubahan===null||x.perubahan===undefined
                ?teksPerbandingan(x)
                :`${x.perubahan>0?'↑':x.perubahan<0?'↓':'—'} ${teksPerbandingan(x)}`}
            </small>
```

Hapus `valueLabel` dari impor bila lint melaporkannya tidak terpakai (masih dipakai tooltip dan peta di halaman yang sama — periksa dulu).

- [ ] **Step 6: Explorer (`IndicatorExplorerPage.jsx:170`)** — label tahunan kini "2025", sama dengan judul kotak; tampilkan hanya bila berbeda:

```jsx
                  {x.label_periode&&x.label_periode!==String(x.tahun)&&<small>{x.label_periode}</small>}
```

- [ ] **Step 7: Jalankan tes, pastikan lulus**

Run: `cd frontend && pnpm test && pnpm lint && pnpm build`
Expected: PASS.

- [ ] **Step 8: Commit** (hanya bila diizinkan)

```bash
git add frontend/src/components/home frontend/src/pages/HomePage.jsx frontend/src/pages/InsightPage.jsx frontend/src/pages/IndicatorExplorerPage.jsx
git commit -m "feat: kartu menampilkan satuan lengkap, periode rilis, dan pembanding periode sama"
```

---

### Task 11: Frontend — pilihan periode di formulir operator dan editor periodisitas admin

**Files:**
- Create: `frontend/src/components/admin/PilihanPeriode.jsx`
- Modify: `frontend/src/pages/AdminPage.jsx` (impor, `SmartSelect` indikator, `select` jenis, blok `periode`, petunjuk, `onCorrect`)
- Modify: `frontend/src/components/admin/IndikatorManager.jsx` (`FormIndikator`: state periodisitas, field baru, `submit`)
- Test: `frontend/src/components/admin/PilihanPeriode.test.jsx` (baru), `frontend/src/components/admin/IndikatorManager.test.jsx`

**Interfaces:**
- Consumes: Task 7 (katalog `pilihan_periode`, `satuan`), Task 6 (form admin `periodisitas`, `bulan_rilis` "3,9"; detail admin `bulan_rilis: number[] | null`), Task 9 (`keteranganSatuan`).
- Produces: `PilihanPeriode({pilihan: {periode:number,label:string}[], value: string, onChange: (string) => void})`.

- [ ] **Step 1: Tulis tes yang gagal**

`frontend/src/components/admin/PilihanPeriode.test.jsx`:

```jsx
/* @vitest-environment jsdom */
import {afterEach, describe, expect, it, vi} from 'vitest'
import {createRoot} from 'react-dom/client'
import {act} from 'react'

import {PilihanPeriode} from './PilihanPeriode'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root
let wadah

function render(element) {
  wadah = document.createElement('div')
  document.body.appendChild(wadah)
  root = createRoot(wadah)
  act(() => root.render(element))
  return wadah
}

afterEach(() => {
  if (root) act(() => root.unmount())
  wadah?.remove()
  root = undefined
})

describe('PilihanPeriode', () => {
  it('menyembunyikan pilihan untuk nilai tahunan dan mengirim periode kosong', () => {
    render(<PilihanPeriode pilihan={[]} value="" onChange={() => {}} />)
    expect(wadah.querySelector('select')).toBeNull()
    expect(wadah.querySelector('input[name="periode"]').value).toBe('')
  })

  it('memakai label dari server apa adanya — bulan saja, tanpa "Semester"', () => {
    const pilihan = [{periode: 1, label: 'Maret'}, {periode: 2, label: 'September'}]
    render(<PilihanPeriode pilihan={pilihan} value="" onChange={() => {}} />)
    const label = [...wadah.querySelectorAll('option:not([disabled])')].map(x => x.textContent)
    expect(label).toEqual(['Maret', 'September'])
    expect(wadah.textContent).not.toContain('Semester')
  })

  it('meneruskan urutan periode yang dipilih', () => {
    const ubah = vi.fn()
    render(<PilihanPeriode pilihan={[{periode: 1, label: 'Semester 1'}, {periode: 2, label: 'Semester 2'}]} value="" onChange={ubah} />)
    const select = wadah.querySelector('select[name="periode"]')
    act(() => {
      select.value = '2'
      select.dispatchEvent(new Event('change', {bubbles: true}))
    })
    expect(ubah).toHaveBeenCalledWith('2')
  })
})
```

Tambahkan ke `describe('IndikatorManager')` di `IndikatorManager.test.jsx`:

```jsx
  it('mengirim bulan rilis sebagai "3,9" saat periodisitas semesteran disimpan', async () => {
    vi.spyOn(endpoints, 'daftarIndikatorAdmin').mockResolvedValue({data: [baris], total: 1, page: 1, page_size: 25})
    vi.spyOn(endpoints, 'detailIndikatorAdmin').mockResolvedValue({
      ...baris,
      kelompok: 'Transformasi Sosial',
      kelompok_makro: 'Non-Makro',
      periodisitas: 'SEMESTERAN',
      bulan_rilis: [3, 9],
      metadata: {},
    })
    const perbarui = vi.spyOn(endpoints, 'perbaruiIndikatorAdmin').mockResolvedValue({status: 'DIPERBARUI'})
    render(<IndikatorManager />)
    await act(async () => {})
    await act(async () => wadah.querySelector('[data-uji="edit-ISV-999"]').click())

    const form = wadah.querySelector('[data-uji="form-indikator"]')
    expect(form.querySelector('[name="periodisitas"]').value).toBe('SEMESTERAN')
    expect([...form.querySelectorAll('[name="bulan_rilis_bagian"]')].map(x => x.value)).toEqual(['3', '9'])

    await act(async () => form.requestSubmit())

    const kiriman = perbarui.mock.calls[0][1]
    expect(kiriman.get('bulan_rilis')).toBe('3,9')
    expect(kiriman.getAll('bulan_rilis_bagian')).toEqual([])
  })

  it('menolak bulan rilis yang terisi sebagian sebelum mengirim', async () => {
    vi.spyOn(endpoints, 'daftarIndikatorAdmin').mockResolvedValue({data: [baris], total: 1, page: 1, page_size: 25})
    vi.spyOn(endpoints, 'detailIndikatorAdmin').mockResolvedValue({
      ...baris, kelompok: 'Transformasi Sosial', kelompok_makro: 'Non-Makro', periodisitas: 'SEMESTERAN', bulan_rilis: null, metadata: {},
    })
    const perbarui = vi.spyOn(endpoints, 'perbaruiIndikatorAdmin').mockResolvedValue({status: 'DIPERBARUI'})
    render(<IndikatorManager />)
    await act(async () => {})
    await act(async () => wadah.querySelector('[data-uji="edit-ISV-999"]').click())

    const form = wadah.querySelector('[data-uji="form-indikator"]')
    form.querySelectorAll('[name="bulan_rilis_bagian"]')[0].value = '3'
    await act(async () => form.requestSubmit())

    expect(perbarui).not.toHaveBeenCalled()
    expect(wadah.textContent).toContain('Isi semua bulan rilis atau kosongkan semuanya')
  })
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd frontend && pnpm test -- src/components/admin`
Expected: FAIL — `PilihanPeriode` tidak ada; field `periodisitas` tidak ditemukan di form.

- [ ] **Step 3: Komponen** — `frontend/src/components/admin/PilihanPeriode.jsx`

```jsx
/* Pilihan periode usulan mengikuti indikator terpilih (spec 2026-09-11 §7.4).
   Labelnya datang dari server — "Maret", "Semester 1", "Triwulan I" — sehingga
   aturan satu-bentuk tidak ditulis ulang di sini. Tanpa pilihan berarti nilai
   tahunan atau target: select disembunyikan dan `periode` dikirim kosong. */
export function PilihanPeriode({pilihan, value, onChange}) {
  if (!pilihan.length) return <input type="hidden" name="periode" value="" />
  return (
    <select name="periode" value={value} onChange={event => onChange(event.target.value)} required aria-label="Periode rilis">
      <option value="" disabled>Pilih periode rilis</option>
      {pilihan.map(item => <option key={item.periode} value={String(item.periode)}>{item.label}</option>)}
    </select>
  )
}
```

- [ ] **Step 4: `AdminPage.jsx`**
  - Impor: `import {PilihanPeriode} from '../components/admin/PilihanPeriode'` dan ganti `import {dateText} from '../lib/format'` menjadi `import {dateText, keteranganSatuan} from '../lib/format'`.
  - Di dalam blok formulir operator, sebelum `<SmartSelect name="id_indikator" …>`, ambil indikator terpilih — letakkan sebagai konstanta di badan komponen tepat sebelum `const submitValue=…`:

```js
  const indikatorTerpilih=catalog.find(x=>x.id_indikator===draft.id_indikator)
```

  - `SmartSelect` indikator: `onChange={value=>setDraft({...draft,id_indikator:value,periode:''})}` (periode lama tidak berlaku untuk indikator lain).
  - `select` jenis: `onChange={e=>setDraft({...draft,jenis:e.target.value,periode:''})}`.
  - Ganti seluruh `<select name="periode">…</select>` menjadi:

```jsx
            <PilihanPeriode
              pilihan={draft.jenis==='target'?[]:(indikatorTerpilih?.pilihan_periode||[])}
              value={draft.periode}
              onChange={periode=>setDraft({...draft,periode})}
            />
```

  - Setelah `<div className="form-pair">` yang memuat input `nilai`, tambahkan keterangan satuan:

```jsx
          {indikatorTerpilih&&<small className="form-hint">{keteranganSatuan(indikatorTerpilih.satuan)}</small>}
```

  - Ganti teks petunjuk `Untuk indikator semesteran, kirim Semester 1 dan Semester 2 sebagai dua usulan. Dashboard otomatis memakai semester terakhir yang telah disetujui.` menjadi `Untuk indikator berkala, kirim tiap rilis sebagai satu usulan. Dasbor otomatis memakai rilis terakhir yang telah disetujui.`
  - `onCorrect`: `periode:row.periode?String(row.periode):''`.

- [ ] **Step 5: `IndikatorManager.jsx`**
  - Tambah konstanta di bawah `FIELD_TERSEMBUNYI`:

```js
const PERIODISITAS = [
  ['TAHUNAN', 'Tahunan'],
  ['SEMESTERAN', 'Semesteran'],
  ['TRIWULANAN', 'Triwulanan'],
  ['BULANAN', 'Bulanan'],
]
// Bulanan tidak memakai bulan rilis: urutannya sudah nama bulan.
const JUMLAH_BULAN_RILIS = {TAHUNAN: 1, SEMESTERAN: 2, TRIWULANAN: 4}
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/* Bulan rilis opsional per periode. Kosong semua berarti label memakai urutan
   ("Semester 1"); terisi berarti label memakai nama bulan saja ("Maret"). */
function BulanRilis({periodisitas, awal}) {
  const jumlah = JUMLAH_BULAN_RILIS[periodisitas] || 0
  if (!jumlah) return null
  const cocok = Array.isArray(awal) && awal.length === jumlah ? awal : []
  return (
    <Field label={jumlah === 1 ? 'Bulan rilis (opsional)' : 'Bulan rilis per periode (opsional)'} wide>
      <div className="form-pair">
        {Array.from({length: jumlah}, (_, i) => (
          <select key={`${periodisitas}-${i}`} name="bulan_rilis_bagian" defaultValue={cocok[i] || ''} aria-label={`Bulan rilis periode ${i + 1}`}>
            <option value="">—</option>
            {NAMA_BULAN.map((nama, b) => <option key={nama} value={b + 1}>{nama}</option>)}
          </select>
        ))}
      </div>
    </Field>
  )
}
```

  - Di `FormIndikator`, setelah `const isEdit = Boolean(editing)`: `const [periodisitas, setPeriodisitas] = useState(editing?.periodisitas || '')`.
  - Di `submit`, ganti tiga baris awal (`event.preventDefault()`, `setSaving(true)`, `const form = new FormData(...)`) menjadi:

```js
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    // Bulan rilis dikirim sebagai satu teks "3,9"; sebagian terisi tidak sah.
    const bagian = form.getAll('bulan_rilis_bagian').filter(Boolean)
    form.delete('bulan_rilis_bagian')
    const jumlah = JUMLAH_BULAN_RILIS[form.get('periodisitas')] || 0
    if (bagian.length && bagian.length !== jumlah) {
      onError('Isi semua bulan rilis atau kosongkan semuanya')
      return
    }
    form.set('bulan_rilis', bagian.join(','))
    setSaving(true)
```

  - Tepat setelah field `satuan` (baris ±164), tambahkan:

```jsx
        <Field label="Periodisitas rilis">
          <select name="periodisitas" value={periodisitas} onChange={event => setPeriodisitas(event.target.value)}>
            <option value="">Belum ditetapkan (tahunan)</option>
            {PERIODISITAS.map(([nilai, label]) => <option key={nilai} value={nilai}>{label}</option>)}
          </select>
        </Field>
        <BulanRilis periodisitas={periodisitas} awal={editing?.bulan_rilis} />
```

  Pastikan galat dari `onError` tampil di halaman seperti galat simpan lain (tes Step 1 memeriksa teksnya). Bila `onError` hanya menyetel state yang dirender di luar form, itu sudah cukup.

- [ ] **Step 6: Jalankan tes, pastikan lulus**

Run: `cd frontend && pnpm test && pnpm lint && pnpm build`
Expected: PASS.

- [ ] **Step 7: Commit** (hanya bila diizinkan)

```bash
git add frontend/src/components/admin frontend/src/pages/AdminPage.jsx
git commit -m "feat: formulir usulan mengikuti periodisitas indikator; admin mengatur bulan rilis"
```

---

### Task 12: Dokumentasi dan verifikasi akhir

**Files:**
- Modify: `AGENTS.md:31` (blok perintah), `AGENTS.md:126` (butir "Satu tabel fakta")

- [ ] **Step 1: `AGENTS.md`** — setelah baris `python -m backend.app.cli perbarui-klasifikasi` (±31), tambahkan:

```powershell

# Isi satuan/periodisitas indikator yang masih kosong dan pecah nilai teks
# multi-rilis ("3.9;3.85") menjadi baris per periode — dari fixture seed
python -m backend.app.cli perbarui-periode-satuan
```

Ganti butir "Satu tabel fakta" (±126) menjadi:

```markdown
- **Satu tabel fakta.** `nilai_indikator` menampung nilai provinsi maupun wilayah, tahunan maupun periodik. `wilayah_kode` selalu terisi (`65` untuk provinsi, bukan NULL); `periode` NULL berarti nilai tahunan, 1..N berarti urutan periode di dalam `indikator.periodisitas` (semester 1–2, triwulan 1–4, bulan 1–12). Label periode tidak disimpan — dihitung `services/periode.py` dari periodisitas + `bulan_rilis` (nama bulan bila ditentukan, urutan bila tidak; tidak pernah gabungan). Kunci alaminya dijaga **dua indeks unik parsial**, bukan satu UNIQUE — sebab NULL tidak pernah sama dengan NULL di SQL.
- **Satuan dan periodisitas.** Isi awalnya di `src/etl/config/atribut_indikator.yaml`; seed, unggahan workbook, dan CLI hanya mengisi kolom yang masih kosong, jadi koreksi admin tidak tertimpa.
```

- [ ] **Step 2: Gerbang CI lokal**

Run (akar repo):

```bash
.venv-sebatik/bin/python -m ruff check . && .venv-sebatik/bin/python -m ruff format --check . && .venv-sebatik/bin/python -m mypy backend src && .venv-sebatik/bin/python -m pytest --cov=backend/app --cov=src --cov-fail-under=80 -q
```

Run (frontend): `cd frontend && pnpm lint && pnpm test && pnpm build`
Expected: seluruhnya hijau; cakupan ≥ 80%. Bila `ruff format --check` gagal pada berkas yang dibuat rencana ini, jalankan `ruff format <berkas>` lalu ulangi.

- [ ] **Step 3: Migrasi naik-turun di PostgreSQL** — dijalankan CI (`.github/workflows/ci.yml`) terhadap PostgreSQL sungguhan. Secara lokal cukup SQLite lewat `tests/integrasi/test_migrasi.py` (sudah termasuk di Step 2).

- [ ] **Step 4: Terapkan ke basis data lokal — WAJIB MINTA IZIN USER DULU.** Basis data pengembangan menunjuk PostgreSQL lokal (`.env`). Setelah user mengizinkan:

```bash
.venv-sebatik/bin/python -m alembic -c backend/alembic.ini upgrade head
.venv-sebatik/bin/python -m backend.app.cli perbarui-periode-satuan
```

Expected keluaran CLI: `Atribut diisi` ≥ 86 (satuan + periodisitas + bulan rilis yang kosong), `Nilai teks dipecah       : 5` (IUP-028 2021–2025), tanpa daftar "Tidak dipecah".

Periksa hasilnya (PGPASSWORD dari `.env`; jangan mencetak rahasia):

```sql
select count(*) filter (where satuan is not null) satuan, count(*) filter (where periodisitas is not null) periodisitas from indikator;
-- harapan: 86 | 86
select count(*) from nilai_indikator n join indikator i using (id_indikator)
 where i.periodisitas <> 'TAHUNAN' and n.nilai_teks like '%;%';
-- harapan: 0
select tahun, periode, nilai from nilai_indikator where id_indikator = 'IUP-028' and jenis = 'realisasi' and wilayah_kode = '65' order by 1, 2;
-- harapan: sepuluh baris, 2025 → (1, 3.9) dan (2, 3.85)
```

- [ ] **Step 5: Periksa di Chrome yang sudah terbuka** (skill `claude-in-chrome`; jangan menjalankan browser kedua). Jalankan backend (`uvicorn backend.app.main:app --port 8000`) dan `pnpm dev`, buka beranda, geser korsel ke kartu TPT. Harapan:
  - judul "Penciptaan Lapangan Kerja yang Baik: Tingkat Pengangguran Terbuka" tanpa "(Semester 1;Semester 2)";
  - angka "3,85%";
  - keterangan "Satuan: Persen · Agustus 2025";
  - pembanding "0,05 poin persen vs Agustus 2024";
  - kartu kemiskinan (ISV-004: tahunan 2025 = 5,54, tahunan 2024 = 6,32) menampilkan keterangan "Satuan: Persen · Tahun 2025 (rilis tidak tercatat)" dan pembanding "0,78 poin persen vs Tahun 2024 (rilis tidak tercatat)" — tahunan dibandingkan dengan tahunan.
  Ambil tangkapan layar untuk laporan.

- [ ] **Step 6: Commit dokumentasi** (hanya bila diizinkan)

```bash
git add AGENTS.md
git commit -m "docs: makna periode, periodisitas, dan perintah perbarui-periode-satuan"
```

---

## Cakupan spec → task

| Spec | Task |
|---|---|
| §2 keputusan 2–3 (urutan periode, label satu-bentuk) | 1, 2 |
| §2 keputusan 4–5 (rilis terbaru, pembanding periode sama) | 8 |
| §2 keputusan 6 (nilai tahunan lama "rilis tidak tercatat") | 1 (`label`), 8 |
| §2 keputusan 7, §7.1 (tampilan satuan) | 9, 10 |
| §2 keputusan 8, §4.3 (isi awal satuan/periodisitas) | 3 |
| §3 model data dan migrasi | 2 |
| §4.1–4.2 YAML dan pemakainya | 3, 4, 5, 6 |
| §4.4 pemecahan nilai teks | 3, 4, 5 |
| §5.1 `services/periode.py` | 1, 2, 7, 8 |
| §5.2 label tahun asal baris pengisi | 2 |
| §5.3 kartu beranda dan Insight | 8, 10 |
| §5.4 usulan operator, katalog, ekspor | 7, 11 |
| §5.5 skrip migrasi lama | 2 |
| §6 kontrak API | 7, 8 |
| §7.2–7.5 frontend | 10, 11 |
| §9 pengujian, §10 selesai bila | tiap task, 12 |

