# Usulan Massal Operator & Penentuan Target — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Operator kab/kota dapat mengimpor workbook "Pemenuhan Data" (realisasi + target + ketersediaan + sumber) sebagai satu usulan massal yang diputuskan dengan satu keputusan verifikator.

**Architecture:** Cermin pola `unggahan_excel`: tabel header `usulan_massal` menyimpan arsip berkas + ringkasan diff; nilai di-parse ulang dari arsip saat keputusan dan di-upsert dalam SATU transaksi. Parser baru di `src/etl/transform/pemenuhan.py` digerakkan peta kolom `workbook.yaml` §`pemenuhan`. Aturan `periksa_pengusulan` dilonggarkan: operator boleh realisasi DAN target untuk wilayahnya.

**Tech Stack:** FastAPI + SQLAlchemy 2.0 + Alembic + openpyxl; React + Vite + Vitest.

**Spec:** `docs/superpowers/specs/2026-09-02-usulan-massal-operator-design.md` — BACA DULU. Semua keputusan desain (1 berkas = 1 keputusan, bukti wajib, ketersediaan ikut, template unduhan, pendekatan batch-unit) berada di sana.

## Global Constraints

- Komentar kode dan pesan commit **bahasa Indonesia**; komentar menjelaskan **mengapa**.
- Arah lapisan: `routers → services → repositories → models` — ditegakkan `tests/unit/test_arsitektur.py`. Router tanpa `select()`, service tanpa impor FastAPI, `text()` hanya di `repositories/`.
- Setiap endpoint JSON wajib `response_model` skema bernama — ditegakkan `tests/api/test_kontrak_openapi.py`.
- Konstanta domain lewat enum `backend/app/models/enums.py`, bukan literal.
- ETL data-driven: nomor kolom/baris/tahun HANYA di `src/etl/config/workbook.yaml`.
- CI: `pytest --cov=backend/app --cov=src --cov-fail-under=80`, ruff, mypy, `pnpm lint/test/build`.
- Frontend: halaman memanggil `api/endpoints.js`, tidak pernah `fetch` langsung; komponen fungsi tanpa `class`.
- Perintah tes dijalankan dari root repo: `python -m pytest ...`.

## Referensi pola yang ditiru (baca sebelum mulai)

| Untuk | Baca |
|---|---|
| Siklus arsip → diff → terapkan | `backend/app/services/unggahan.py` |
| Endpoint unggah + multipart | `backend/app/routers/unggahan.py` |
| Endpoint usulan + bukti + verifikasi | `backend/app/routers/usulan.py` |
| Model tata kelola | `backend/app/models/tata_kelola.py` |
| Query tata kelola | `backend/app/repositories/tata_kelola.py` |
| Skema respons | `backend/app/schemas/unggahan.py` |
| Tes API dengan workbook sintetis | `tests/api/test_unggahan.py` |
| Migrasi batch (SQLite) | `backend/alembic/versions/0003_perluas_kode_sdgs.py` |
| Benih akun uji | `tests/api/conftest.py` (admin, `verifikator.65`, `operator.6501.1` terkunci 6501; sandi `SANDI_ADMIN`) |

---

### Task 1: Enum, model, dan migrasi tiga tabel baru

**Files:**
- Modify: `backend/app/models/enums.py`
- Modify: `backend/app/models/tata_kelola.py` (tambah 2 kelas di akhir)
- Modify: `backend/app/models/indikator.py` (tambah `KetersediaanWilayah`)
- Modify: `backend/app/models/__init__.py` (ekspor)
- Create: `backend/alembic/versions/0004_usulan_massal.py`
- Test: `tests/integrasi/test_model_usulan_massal.py`

**Interfaces:**
- Produces: `StatusKetersediaan` (StrEnum: `TERSEDIA`, `TIDAK_TERSEDIA`); model `UsulanMassal`, `BuktiMassal`, `KetersediaanWilayah` — dipakai Task 4–6.

- [ ] **Step 1: Tulis tes yang gagal**

`tests/integrasi/test_model_usulan_massal.py`:

```python
"""Bentuk tabel usulan massal: kolom, tipe, dan relasi terdefinisi benar."""

from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.models import Base, BuktiMassal, KetersediaanWilayah, StatusKetersediaan, UsulanMassal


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

        sesi.add(BuktiMassal(massal_id=massal.id, nama_file="b.pdf", path_file="/tmp/b.pdf", ukuran=3, checksum_sha256="b" * 64))
        sesi.commit()
        assert len(sesi.query(BuktiMassal).filter_by(massal_id=massal.id).all()) == 1


def test_ketersediaan_wilayah_pk_komposit():
    with _sesi() as sesi:
        sesi.add(KetersediaanWilayah(id_indikator="ISV-001", wilayah_kode="6501", status="TERSEDIA"))
        sesi.commit()
        baris = sesi.get(KetersediaanWilayah, ("ISV-001", "6501"))
        assert baris.status == "TERSEDIA"
        assert baris.sumber is None
```

- [ ] **Step 2: Jalankan — pastikan gagal impor**

Run: `python -m pytest tests/integrasi/test_model_usulan_massal.py -v`
Expected: FAIL `ImportError: cannot import name 'UsulanMassal'`

- [ ] **Step 3: Enum — tambah di `backend/app/models/enums.py`** setelah `StatusUnggahan`:

```python
class StatusKetersediaan(StrEnum):
    """Status ketersediaan data per indikator per wilayah (workbook pemenuhan)."""

    TERSEDIA = "TERSEDIA"
    TIDAK_TERSEDIA = "TIDAK_TERSEDIA"
```

- [ ] **Step 4: Model — akhir `backend/app/models/tata_kelola.py`** (impor `StatusKetersediaan` dari `.enums` bersama impor yang ada):

```python
class UsulanMassal(Base):
    """Satu berkas 'Pemenuhan Data' = satu unit usulan dan satu keputusan."""

    __tablename__ = "usulan_massal"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pengusul_id: Mapped[int] = mapped_column(ForeignKey("pengguna.id"), nullable=False)
    wilayah_kode: Mapped[str] = mapped_column(ForeignKey("wilayah.kode"), nullable=False)
    nama_file_asli: Mapped[str] = mapped_column(Text, nullable=False)
    path_arsip: Mapped[str] = mapped_column(Text, nullable=False)
    checksum_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default=StatusVerifikasi.MENUNGGU)
    ringkasan_diff: Mapped[str | None] = mapped_column(Text)
    alasan_penolakan: Mapped[str | None] = mapped_column(Text)
    verifikator_id: Mapped[int | None] = mapped_column(ForeignKey("pengguna.id"))
    dibuat_pada: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    diputus_pada: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        CheckConstraint(
            "status IN (" + ",".join(f"'{item}'" for item in STATUS_VERIFIKASI) + ")",
            name="ck_usulan_massal_status",
        ),
        Index("ix_usulan_massal_status", "status"),
        Index("ix_usulan_massal_pengusul", "pengusul_id"),
    )


class BuktiMassal(Base):
    """Bukti pendukung usulan massal; isi berkas di filesystem."""

    __tablename__ = "usulan_massal_bukti"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    massal_id: Mapped[int] = mapped_column(ForeignKey("usulan_massal.id", ondelete="CASCADE"), nullable=False)
    nama_file: Mapped[str] = mapped_column(Text, nullable=False)
    path_file: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str | None] = mapped_column(String(120))
    ukuran: Mapped[int] = mapped_column(BigInteger, nullable=False)
    checksum_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    diunggah_pada: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    __table_args__ = (Index("ix_bukti_massal", "massal_id"),)
```

Di `backend/app/models/indikator.py`, setelah `NilaiIndikator`:

```python
class KetersediaanWilayah(Base):
    """Status ketersediaan data per indikator per wilayah, dari workbook pemenuhan.

    Berbeda dari `snapshot_ketersediaan` yang mencatat riwayat provinsi: tabel ini
    menyimpan klaim eksplisit operator ("sudah dicek, tidak tersedia") yang tidak
    bisa diturunkan dari keberadaan baris nilai.
    """

    __tablename__ = "ketersediaan_wilayah"

    id_indikator: Mapped[str] = mapped_column(
        ForeignKey("indikator.id_indikator", ondelete="CASCADE"), primary_key=True
    )
    wilayah_kode: Mapped[str] = mapped_column(ForeignKey("wilayah.kode"), primary_key=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    sumber: Mapped[str | None] = mapped_column(Text)
    diubah_pada: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
```

Perbarui `backend/app/models/__init__.py` agar mengekspor `UsulanMassal`, `BuktiMassal`, `KetersediaanWilayah`, `StatusKetersediaan` mengikuti baris ekspor yang sudah ada.

- [ ] **Step 5: Tes model lulus**

Run: `python -m pytest tests/integrasi/test_model_usulan_massal.py -v`
Expected: PASS (3 tes)

- [ ] **Step 6: Migrasi Alembic `backend/alembic/versions/0004_usulan_massal.py`**

```python
"""Tabel usulan massal operator: header batch, bukti, ketersediaan per wilayah.

Revision ID: 0004_usulan_massal
Revises: 0003_kode_sdgs_text
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0004_usulan_massal"
down_revision = "0003_kode_sdgs_text"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "usulan_massal",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("pengusul_id", sa.Integer(), nullable=False),
        sa.Column("wilayah_kode", sa.String(length=8), nullable=False),
        sa.Column("nama_file_asli", sa.Text(), nullable=False),
        sa.Column("path_arsip", sa.Text(), nullable=False),
        sa.Column("checksum_sha256", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("ringkasan_diff", sa.Text(), nullable=True),
        sa.Column("alasan_penolakan", sa.Text(), nullable=True),
        sa.Column("verifikator_id", sa.Integer(), nullable=True),
        sa.Column("dibuat_pada", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("diputus_pada", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["pengusul_id"], ["pengguna.id"]),
        sa.ForeignKeyConstraint(["verifikator_id"], ["pengguna.id"]),
        sa.ForeignKeyConstraint(["wilayah_kode"], ["wilayah.kode"]),
        sa.CheckConstraint(
            "status IN ('MENUNGGU_VERIFIKASI','DISETUJUI','DITOLAK')", name="ck_usulan_massal_status"
        ),
    )
    op.create_index("ix_usulan_massal_status", "usulan_massal", ["status"])
    op.create_index("ix_usulan_massal_pengusul", "usulan_massal", ["pengusul_id"])

    op.create_table(
        "usulan_massal_bukti",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("massal_id", sa.Integer(), nullable=False),
        sa.Column("nama_file", sa.Text(), nullable=False),
        sa.Column("path_file", sa.Text(), nullable=False),
        sa.Column("mime_type", sa.String(length=120), nullable=True),
        sa.Column("ukuran", sa.BigInteger(), nullable=False),
        sa.Column("checksum_sha256", sa.String(length=64), nullable=False),
        sa.Column("diunggah_pada", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["massal_id"], ["usulan_massal.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_bukti_massal", "usulan_massal_bukti", ["massal_id"])

    op.create_table(
        "ketersediaan_wilayah",
        sa.Column("id_indikator", sa.String(length=16), nullable=False),
        sa.Column("wilayah_kode", sa.String(length=8), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("sumber", sa.Text(), nullable=True),
        sa.Column("diubah_pada", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id_indikator", "wilayah_kode"),
        sa.ForeignKeyConstraint(["id_indikator"], ["indikator.id_indikator"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["wilayah_kode"], ["wilayah.kode"]),
    )


def downgrade() -> None:
    op.drop_table("ketersediaan_wilayah")
    op.drop_table("usulan_massal_bukti")
    op.drop_table("usulan_massal")
```

Perhatian: `wilayah_kode` di model memakai FK ke `wilayah.kode` — cocokkan panjang `String` dengan definisi kolom `wilayah.kode` di `backend/app/models/wilayah.py` (baca berkas itu; pakai panjang yang sama persis di migrasi).

- [ ] **Step 7: Migrasi naik-turun terverifikasi**

Run: `python -m alembic -c backend/alembic.ini upgrade head && python -m alembic -c backend/alembic.ini downgrade -1 && python -m alembic -c backend/alembic.ini upgrade head`
Expected: ketiganya sukses tanpa galat. `python -m pytest tests/integrasi/test_migrasi.py -v` juga PASS.

- [ ] **Step 8: Commit**

```bash
git add backend/app/models/ backend/alembic/versions/0004_usulan_massal.py tests/integrasi/test_model_usulan_massal.py
git commit -m "feat: tabel usulan_massal, bukti, dan ketersediaan_wilayah"
```

---

### Task 2: Parser workbook pemenuhan (ETL, data-driven)

**Files:**
- Modify: `src/etl/config/workbook.yaml` (bagian `pemenuhan:`)
- Create: `src/etl/transform/pemenuhan.py`
- Test: `tests/etl/test_pemenuhan_parser.py`

**Interfaces:**
- Consumes: `DatasetTidakValid` dari `src.etl.database` (nilai `ValueError`).
- Produces: `transformasi_pemenuhan(isi: bytes, wilayah_kode: str, nama_asli: str) -> dict` berbentuk
  `{"nilai": [{"id": str, "tahun": int, "jenis": "realisasi"|"target", "nilai": float, "sumber": str|None}], "ketersediaan": [{"id": str, "status": "TERSEDIA"|"TIDAK_TERSEDIA", "sumber": str|None}]}`;
  raise `DatasetTidakValid` bila: sheet `wilayah_kode` tidak ada, ada ID indikator tak dikenal (divalidasi pemanggil — parser hanya memeriksa format ID `XXX-###`), atau sel berisi teks yang bukan angka.

- [ ] **Step 1: Tulis tes yang gagal**

`tests/etl/test_pemenuhan_parser.py`:

```python
"""Parser workbook 'Pemenuhan Data': data kotor dunia nyata harus dibersihkan."""

from __future__ import annotations

import io

import pytest
from openpyxl import Workbook

from src.etl.database import DatasetTidakValid
from src.etl.transform.pemenuhan import transformasi_pemenuhan


def _workbook(sheet_nama: str = "6501", baris_isv001: list | None = None) -> bytes:
    """Replika struktur berkas nyata: header 2 tingkat, kolom Realisasi/Target."""
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_nama
    ws.append(["ID Indikator", "Nama Indikator", "Ketersediaan Data", "Sumber Data",
               "Realisasi", None, None, None, None, "Target", None, None, None, None, None])
    ws.append([None, None, None, None, 2021, 2022, 2023, 2024, 2025, 2025, 2026, 2027, 2028, 2029, "Target 2045"])
    ws.append(["ISV-001", "PDRB per Kapita", "Tersedia", "BPS", *(baris_isv001 or [])])
    ws.append(["ISV-002", "Indeks Biru", "Tidak Tersedia", None] + [None] * 10)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def test_nilai_bersih_dibaca_lengkap():
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=[154.01, 211.91, 218.442, 209.057, 215.362]), "6501", "uji.xlsx")
    realisasi = {b["tahun"]: b["nilai"] for b in hasil["nilai"] if b["jenis"] == "realisasi"}
    assert realisasi == {2021: 154.01, 2022: 211.91, 2023: 218.442, 2024: 209.057, 2025: 215.362}
    assert hasil["nilai"][0]["sumber"] == "BPS"


def test_desimal_koma_dan_spasi_dinormalisasi():
    # '334,38 ' dengan spasi buntut dan koma desimal — persis sel nyata di sheet 6503.
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=["2,44", " 1,89 ", 1.93, "2.08", None]), "6501", "uji.xlsx")
    realisasi = {b["tahun"]: b["nilai"] for b in hasil["nilai"] if b["jenis"] == "realisasi"}
    assert realisasi == {2021: 2.44, 2022: 1.89, 2023: 1.93, 2024: 2.08}


def test_kolom_target_dibaca_dengan_jenis_target():
    baris = [None] * 5 + [334.38, "338,6", 342.81, 347.03, 351.25, 400.0]
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=baris), "6501", "uji.xlsx")
    target = {b["tahun"]: b["nilai"] for b in hasil["nilai"] if b["jenis"] == "target"}
    assert target == {2025: 334.38, 2026: 338.6, 2027: 342.81, 2028: 347.03, 2029: 351.25, 2045: 400.0}


def test_sel_kosong_tidak_menghasilkan_baris():
    hasil = transformasi_pemenuhan(_workbook(baris_isv001=[None] * 15), "6501", "uji.xlsx")
    assert [b for b in hasil["nilai"] if b["id"] == "ISV-001"] == []


def test_ketersediaan_dinormalisasi_dan_sel_kosong_dilewati():
    hasil = transformasi_pemenuhan(_workbook(), "6501", "uji.xlsx")
    status = {b["id"]: b["status"] for b in hasil["ketersediaan"]}
    assert status == {"ISV-001": "TERSEDIA", "ISV-002": "TIDAK_TERSEDIA"}


def test_sheet_wilayah_lain_diabaikan():
    hasil = transformasi_pemenuhan(_workbook(sheet_nama="6502"), "6501", "uji.xlsx")
    assert hasil["nilai"] == []  # sheet 6501 tidak ada -> kosong, bukan galat


def test_sheet_wilayah_diminta_wajib_ada():
    with pytest.raises(DatasetTidakValid):
        transformasi_pemenuhan(_workbook(sheet_nama="wilayaku"), "6501", "uji.xlsx")


def test_sel_teks_aneh_ditolak_keras():
    with pytest.raises(DatasetTidakValid):
        transformasi_pemenuhan(_workbook(baris_isv001=["n/a"] + [None] * 4), "6501", "uji.xlsx")
```

Catatan: `test_sheet_wilayah_lain_diabaikan` dan `test_sheet_wilayah_diminta_wajib_ada` di atas sengaja membedakan dua hal: sheet **bernama kode wilayah lain** (valid Excel, diabaikan) vs **tidak ada sheet milik wilayah operator sama sekali** (berkas salah, `DatasetTidakValid`).

- [ ] **Step 2: Jalankan — gagal impor**

Run: `python -m pytest tests/etl/test_pemenuhan_parser.py -v`
Expected: FAIL `ModuleNotFoundError: src.etl.transform.pemenuhan`

- [ ] **Step 3: Konfigurasi `workbook.yaml`** — tambah setelah bagian `nilai:`:

```yaml
# Workbook "Pemenuhan Data" kab/kota: satu sheet per wilayah, header dua tingkat.
pemenuhan:
  baris_header: [1, 2]
  baris:
    awal: 3
    akhir: null
  kolom:
    id_indikator: "ID Indikator"
    nama: "Nama Indikator"
    ketersediaan: "Ketersediaan Data"
    sumber: "Sumber Data"
  # Grup kolom nilai: label grup di baris 1, tahun di baris 2.
  grup:
    - label: "Realisasi"
      jenis: realisasi
      tahun: [2021, 2022, 2023, 2024, 2025]
    - label: "Target"
      jenis: target
      tahun: [2025, 2026, 2027, 2028, 2029]
      # Kolom terakhir grup target berlabel teks, bukan angka.
      kolom_akhir_label: "Target 2045"
      tahun_kolom_label: 2045
```

Muat konfigurasi lewat loader yang sudah ada di `src/etl/config/` (baca `loader.py` di folder itu dan ikuti cara bagian `master`/`nilai` dimuat; tambahkan `pemenuhan` sebagai kunci baru pada objek konfigurasi — JANGAN menulis nomor kolom di kode).

- [ ] **Step 4: Implementasi `src/etl/transform/pemenuhan.py`**

```python
"""Transformasi workbook 'Pemenuhan Data' kab/kota menjadi dataset nilai.

Berbeda dari pipeline master (provinsi-sentris): berkas ini multi-sheet — satu
sheet per wilayah — dan hanya sheet milik pengunggah yang diproses. Peta kolom
ada di workbook.yaml bagian `pemenuhan`, bukan di sini.
"""

from __future__ import annotations

import re
from typing import Any

from openpyxl import load_workbook

from ..config import baca_konfigurasi  # sesuaikan dengan nama loader nyata di src/etl/config
from ..database import DatasetTidakValid

_POLA_ID = re.compile(r"^[A-Z]{2,4}-\d{3}$")


def _angka(sel: Any, konteks: str) -> float:
    """Terima angka Excel, teks '2,44', dan ' 334,38 '; tolak lainnya keras."""
    if sel is None or (isinstance(sel, str) and not sel.strip()):
        raise DatasetTidakValid(f"Sel kosong pada {konteks} — baris wajib diisi atau dihapus")
    if isinstance(sel, (int, float)):
        return float(sel)
    teks = str(sel).strip().replace(",", ".")
    try:
        return float(teks)
    except ValueError as exc:
        raise DatasetTidakValid(f"Nilai tidak dapat dibaca pada {konteks}: {sel!r}") from exc


def _ketersediaan(sel: Any) -> str | None:
    if sel is None or not str(sel).strip():
        return None
    return "TIDAK_TERSEDIA" if "tidak" in str(sel).lower() else "TERSEDIA"


def transformasi_pemenuhan(isi: bytes, wilayah_kode: str, nama_asli: str) -> dict[str, Any]:
    konfig = baca_konfigurasi().pemenuhan
    wb = load_workbook(__import__("io").BytesIO(isi), read_only=True, data_only=True)
    if wilayah_kode not in wb.sheetnames:
        raise DatasetTidakValid(f"Sheet '{wilayah_kode}' tidak ditemukan di {nama_asli}")
    ws = wb[wilayah_kode]
    baris_data = list(ws.iter_rows(values_only=True))

    header1, header2 = baris_data[konfig.baris_header[0] - 1], baris_data[konfig.baris_header[1] - 1]
    # Posisi kolom dicari dari header, bukan hardcode.
    kolom = {}
    for idx, judul in enumerate(header1):
        if judul and str(judul).strip():
            kolom.setdefault(str(judul).strip(), idx)
    posisi = {nama: kolom[label] for nama, label in konfig.kolom.items() if label in kolom}

    # Grup kolom nilai: kolom pertama grup = posisi label grup di baris 1.
    grup = []
    for g in konfig.grup:
        if g.label not in kolom:
            continue
        awal = kolom[g.label]
        grup.append((g.jenis, awal, g))

    hasil: dict[str, Any] = {"nilai": [], "ketersediaan": []}
    for nomor, baris in enumerate(baris_data[konfig.baris.awal - 1 :], start=konfig.baris.awal):
        if not baris or not baris[posisi["id_indikator"]]:
            continue
        id_indikator = str(baris[posisi["id_indikator"]]).strip()
        if not _POLA_ID.match(id_indikator):
            raise DatasetTidakValid(f"ID indikator tidak dikenali di baris {nomor}: {id_indikator!r}")
        sumber = baris[posisi["sumber"]] if "sumber" in posisi else None
        sumber = str(sumber).strip() if sumber else None

        for jenis, awal, g in grup:
            for offset, tahun in enumerate(g.tahun):
                sel = baris[awal + offset] if awal + offset < len(baris) else None
                if sel is None or (isinstance(sel, str) and not sel.strip()):
                    continue
                hasil["nilai"].append(
                    {
                        "id": id_indikator,
                        "tahun": int(tahun),
                        "jenis": jenis,
                        "nilai": _angka(sel, f"{id_indikator} {jenis} {tahun}"),
                        "sumber": sumber,
                    }
                )
        # Kolom label bebas di ujung grup target ("Target 2045").
        for jenis, awal, g in grup:
            if getattr(g, "kolom_akhir_label", None) and len(baris) > awal + len(g.tahun):
                sel = baris[awal + len(g.tahun)]
                if sel is not None and str(sel).strip():
                    hasil["nilai"].append(
                        {
                            "id": id_indikator,
                            "tahun": g.tahun_kolom_label,
                            "jenis": jenis,
                            "nilai": _angka(sel, f"{id_indikator} {jenis} {g.tahun_kolom_label}"),
                            "sumber": sumber,
                        }
                    )

        status = _ketersediaan(baris[posisi["ketersediaan"]] if "ketersediaan" in posisi else None)
        if status is not None:
            hasil["ketersediaan"].append({"id": id_indikator, "status": status, "sumber": sumber})
    return hasil
```

Sesuaikan `baca_konfigurasi` dengan API loader nyata (`src/etl/config/`): jika loader mengembalikan dict, akses `konfig["pemenuhan"]`; jika dataclass, tambahkan field. Juga hapis `__import__("io")` menjadi `import io` biasa di atas berkas — ditulis begini hanya untuk ringkas; kode final harus polos.

- [ ] **Step 5: Tes parser lulus**

Run: `python -m pytest tests/etl/test_pemenuhan_parser.py -v`
Expected: PASS (8 tes)

- [ ] **Step 6: Commit**

```bash
git add src/etl/transform/pemenuhan.py src/etl/config/workbook.yaml src/etl/config/ tests/etl/test_pemenuhan_parser.py
git commit -m "feat: parser workbook pemenuhan data per wilayah"
```

---

### Task 3: Longgarkan aturan — operator boleh mengusulkan target

**Files:**
- Modify: `backend/app/services/verifikasi.py:34-35`
- Modify: `tests/unit/test_services_analitik.py:120-125`

**Interfaces:**
- Produces: `periksa_pengusulan(peran="OPERATOR", jenis="target", ...)` → `None` (diterima). Dipakai Task 6.

- [ ] **Step 1: Ubah tes lama menjadi asersi perilaku baru**

Ganti `test_operator_hanya_boleh_mengusulkan_realisasi` di `tests/unit/test_services_analitik.py`:

```python
def test_operator_boleh_mengusulkan_realisasi_dan_target():
    """Spec 2026-09-02: target kab/kota diusulkan operator untuk wilayahnya."""
    for jenis in ("realisasi", "target"):
        assert (
            svc_verifikasi.periksa_pengusulan(
                peran="OPERATOR", jenis=jenis, wilayah_operator="6501", wilayah_diminta=None
            )
            is None
        )
```

- [ ] **Step 2: Jalankan — tes baru gagal**

Run: `python -m pytest tests/unit/test_services_analitik.py -v -k operator_boleh`
Expected: FAIL (`penolakan.kode == 403` — aturan lama masih menolak target)

- [ ] **Step 3: Hapus cabang larangan di `verifikasi.py`**

Hapus dua baris ini (baris 34–35):

```python
    if peran == Peran.OPERATOR and jenis != JenisNilai.REALISASI:
        return Penolakan(403, "Operator hanya dapat mengusulkan nilai realisasi")
```

Operator tetap terkunci wilayah lewat `lingkup_wilayah` di bawahnya — tidak ada jalur menulis wilayah `65`.

- [ ] **Step 4: Seluruh tes unit lulus**

Run: `python -m pytest tests/unit/ -v`
Expected: PASS semua (tidak ada tes lain yang mengandalkan 403 itu — sudah diverifikasi dengan grep).

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/verifikasi.py tests/unit/test_services_analitik.py
git commit -m "feat: operator boleh mengusulkan target untuk wilayahnya"
```

---

### Task 4: Repository usulan massal & ketersediaan

**Files:**
- Modify: `backend/app/repositories/tata_kelola.py`
- Modify: `backend/app/repositories/nilai.py` (fungsi `semua_nilai_wilayah`)
- Test: `tests/integrasi/test_repository_usulan_massal.py`

**Interfaces:**
- Consumes: model Task 1.
- Produces (dipakai Task 5–6):
  - `catat_usulan_massal(session, **kolom) -> UsulanMassal`
  - `ambil_usulan_massal(session, massal_id) -> UsulanMassal | None`
  - `ambil_usulan_massal_menunggu(session, massal_id) -> UsulanMassal | None`
  - `daftar_usulan_massal(session, *, pengusul_id: int | None = None, batas: int = 20) -> list[tuple[UsulanMassal, str | None]]` (join username pengusul)
  - `catat_bukti_massal(session, **kolom) -> BuktiMassal`; `daftar_bukti_massal(session, massal_id) -> list[BuktiMassal]`; `ambil_bukti_massal(session, massal_id, bukti_id) -> BuktiMassal | None`
  - `putuskan_usulan_massal(massal, *, keputusan, alasan, verifikator_id, waktu)` (mutasi kolom status/verifikator/alasan/diputus_pada)
  - `upsert_ketersediaan_wilayah(session, *, id_indikator, wilayah_kode, status, sumber, waktu)`
  - `repo_nilai.semua_nilai_wilayah(session, wilayah_kode)` — cermin `semua_nilai_provinsi` dengan filter wilayah.

- [ ] **Step 1: Tulis tes integrasi yang gagal**

`tests/integrasi/test_repository_usulan_massal.py` (ikuti pola engine inline di `tests/api/test_unggahan.py:192-209`; fixture `db_uji` dari `tests/api/conftest.py`):

```python
"""Query repository usulan massal di atas benih uji."""

from __future__ import annotations

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.models import StatusVerifikasi
from backend.app.repositories import nilai as repo_nilai
from backend.app.repositories import tata_kelola as repo


@pytest.fixture()
def sesi(db_uji):
    mesin = create_engine(db_uji)
    pabrik = sessionmaker(bind=mesin)
    with pabrik() as s:
        yield s
    mesin.dispose()


def test_siklus_catat_ambil_putuskan(sesi):
    massal = repo.catat_usulan_massal(
        sesi, pengusul_id=3, wilayah_kode="6501", nama_file_asli="a.xlsx",
        path_arsip="/tmp/a.xlsx", checksum_sha256="a" * 64,
    )
    sesi.commit()
    assert repo.ambil_usulan_massal_menunggu(sesi, massal.id) is not None

    repo.putuskan_usulan_massal(
        massal, keputusan=StatusVerifikasi.DISETUJUI, alasan=None, verifikator_id=2, waktu=None
    )
    sesi.commit()
    assert repo.ambil_usulan_massal_menunggu(sesi, massal.id) is None
    assert massal.status == "DISETUJUI"


def test_daftar_massal_filter_pengusul_dan_join_username(sesi):
    repo.catat_usulan_massal(
        sesi, pengusul_id=3, wilayah_kode="6501", nama_file_asli="a.xlsx",
        path_arsip="/tmp/a.xlsx", checksum_sha256="a" * 64,
    )
    sesi.commit()
    milik = repo.daftar_usulan_massal(sesi, pengusul_id=3)
    assert len(milik) == 1 and milik[0][1]  # username ikut terbawa
    assert repo.daftar_usulan_massal(sesi, pengusul_id=999) == []


def test_upsert_ketersediaan_wilayah(sesi):
    repo.upsert_ketersediaan_wilayah(sesi, id_indikator="ISV-001", wilayah_kode="6501", status="TERSEDIA", sumber="BPS", waktu=None)
    repo.upsert_ketersediaan_wilayah(sesi, id_indikator="ISV-001", wilayah_kode="6501", status="TIDAK_TERSEDIA", sumber=None, waktu=None)
    sesi.commit()
    from sqlalchemy import select

    from backend.app.models import KetersediaanWilayah

    baris = sesi.scalars(
        select(KetersediaanWilayah).where(KetersediaanWilayah.id_indikator == "ISV-001")
    ).one()
    assert baris.status == "TIDAK_TERSEDIA"  # upsert menimpa, bukan menduplikasi


def test_semua_nilai_wilayah(sesi):
    baris = repo_nilai.semua_nilai_wilayah(sesi, "6501")
    assert all(b.wilayah_kode == "6501" for b in baris)
    assert len(baris) >= 1  # benih memuat nilai wilayah 6501
```

(Hapus kejanggalan `where_by :=` di atas — tulis `select(...).where(...)` polos. Pengecualian: jika benih tidak memuat nilai 6501, baca `tests/api/conftest.py` dan sesuaikan asersi terakhir dengan isi benih.)

- [ ] **Step 2: Jalankan — gagal atribut**

Run: `python -m pytest tests/integrasi/test_repository_usulan_massal.py -v`
Expected: FAIL `AttributeError: ... has no attribute 'catat_usulan_massal'`

- [ ] **Step 3: Implementasi** — tambahkan di `repositories/tata_kelola.py` (impor model `UsulanMassal`, `BuktiMassal`, `KetersediaanWilayah` dari `..models`):

```python
def catat_usulan_massal(session: Session, **kolom: Any) -> UsulanMassal:
    massal = UsulanMassal(**kolom)
    session.add(massal)
    session.flush()  # id dibutuhkan penamaan folder bukti
    return massal


def ambil_usulan_massal(session: Session, massal_id: int) -> UsulanMassal | None:
    return session.get(UsulanMassal, massal_id)


def ambil_usulan_massal_menunggu(session: Session, massal_id: int) -> UsulanMassal | None:
    stmt = select(UsulanMassal).where(UsulanMassal.id == massal_id, UsulanMassal.status == StatusVerifikasi.MENUNGGU)
    return session.scalars(stmt).first()


def daftar_usulan_massal(
    session: Session, *, pengusul_id: int | None = None, batas: int = 20
) -> list[tuple[UsulanMassal, str | None]]:
    stmt = (
        select(UsulanMassal, Pengguna.username)
        .join(Pengguna, Pengguna.id == UsulanMassal.pengusul_id, isouter=True)
        .order_by(UsulanMassal.dibuat_pada.desc(), UsulanMassal.id.desc())
        .limit(batas)
    )
    if pengusul_id is not None:
        stmt = stmt.where(UsulanMassal.pengusul_id == pengusul_id)
    return [(baris, username) for baris, username in session.execute(stmt)]


def putuskan_usulan_massal(
    massal: UsulanMassal, *, keputusan: str, alasan: str | None, verifikator_id: int, waktu: Any
) -> None:
    massal.status = keputusan
    massal.verifikator_id = verifikator_id
    massal.alasan_penolakan = alasan
    massal.diputus_pada = waktu


def catat_bukti_massal(session: Session, **kolom: Any) -> BuktiMassal:
    bukti = BuktiMassal(**kolom)
    session.add(bukti)
    return bukti


def daftar_bukti_massal(session: Session, massal_id: int) -> list[BuktiMassal]:
    stmt = select(BuktiMassal).where(BuktiMassal.massal_id == massal_id).order_by(BuktiMassal.id)
    return list(session.scalars(stmt))


def ambil_bukti_massal(session: Session, massal_id: int, bukti_id: int) -> BuktiMassal | None:
    stmt = select(BuktiMassal).where(BuktiMassal.id == bukti_id, BuktiMassal.massal_id == massal_id)
    return session.scalars(stmt).first()


def upsert_ketersediaan_wilayah(
    session: Session, *, id_indikator: str, wilayah_kode: str, status: str, sumber: str | None, waktu: Any
) -> None:
    from sqlalchemy.dialects.sqlite import insert as insert_sqlite

    # ponytail: ON CONFLICT via dialek sqlite; PostgreSQL memakaidialeknya sendiri
    # saat CI — bila terasa rapuh, ganti dengan SELECT+UPDATE polos.
    stmt = insert_sqlite(KetersediaanWilayah).values(
        id_indikator=id_indikator, wilayah_kode=wilayah_kode, status=status, sumber=sumber, diubah_pada=waktu
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=[KetersediaanWilayah.id_indikator, KetersediaanWilayah.wilayah_kode],
        set_={"status": stmt.excluded.status, "sumber": stmt.excluded.sumber, "diubah_pada": stmt.excluded.diubah_pada},
    )
    session.execute(stmt)
```

Catatan implementasi `upsert_ketersediaan_wilayah`: repo ini harus jalan di SQLite DAN PostgreSQL. Cara paling polos lintas dialek — SELECT dulu, UPDATE bila ada, INSERT bila tidak (tanpa `insert_sqlite`):

```python
def upsert_ketersediaan_wilayah(
    session: Session, *, id_indikator: str, wilayah_kode: str, status: str, sumber: str | None, waktu: Any
) -> None:
    baris = session.get(KetersediaanWilayah, (id_indikator, wilayah_kode))
    if baris is None:
        baris = KetersediaanWilayah(id_indikator=id_indikator, wilayah_kode=wilayah_kode)
        session.add(baris)
    baris.status = status
    baris.sumber = sumber
    baris.diubah_pada = waktu
```

Pakai versi kedua (SELECT+UPDATE) — lebih membosankan tapi bebas dialek. Hapus contoh pertama.

Di `repositories/nilai.py`, salin `semua_nilai_provinsi` menjadi `semua_nilai_wilayah(session, wilayah_kode: str)` dengan filter `NilaiIndikator.wilayah_kode == wilayah_kode` (baca implementasi aslinya dan tiru persis).

- [ ] **Step 4: Tes lulus**

Run: `python -m pytest tests/integrasi/test_repository_usulan_massal.py -v`
Expected: PASS (4 tes)

- [ ] **Step 5: Commit**

```bash
git add backend/app/repositories/ tests/integrasi/test_repository_usulan_massal.py
git commit -m "feat: repository usulan massal dan ketersediaan wilayah"
```

---

### Task 5: Service usulan massal (template, unggah+diff, putuskan)

**Files:**
- Create: `backend/app/services/usulan_massal.py`
- Test: `tests/unit/test_services_usulan_massal.py` (aturan murni) + `tests/integrasi/test_service_usulan_massal.py` (alur DB)

**Interfaces:**
- Consumes: parser Task 2 (`transformasi_pemenuhan`), repo Task 4, `svc_bukti` (`periksa_lampiran`, `simpan`), `svc_unggahan` (`arsipkan`, `berekstensi_excel`, `ukuran_wajar`), `repo_nilai.upsert` (dipakai `verifikasi.putuskan` — baca signature di `repositories/nilai.py`), `svc_verifikasi.periksa_keputusan`.
- Produces (dipakai Task 6):
  - `BerkasTidakValid(Exception)` (milik modul ini)
  - `susun_template(session, wilayah_kode) -> bytes` — `.xlsx` 1 sheet `wilayah_kode`, header 2 baris sama seperti berkas nyata, 86 baris indikator prefill ID+nama
  - `unggah(session, *, isi: bytes, nama_asli: str, wilayah_kode: str, pengusul_id: int, lampiran: Sequence[svc_bukti.Lampiran]) -> dict` — `{"id": int, "diff": {...}}`; `DatasetTidakValid` → `BerkasTidakValid`; ID tak dikenal → `BerkasTidakValid` (cek ke tabel indikator via `repo_indikator.ada`).
  - `riwayat(session, *, pengusul_id: int | None) -> dict`
  - `detail(session, massal_id) -> dict | None`
  - `putuskan(session, massal, *, keputusan: str, alasan: str | None, verifikator_id: int) -> None` — satu transaksi.

- [ ] **Step 1: Tes unit aturan diff (murni, tanpa DB)**

`tests/unit/test_services_usulan_massal.py`:

```python
"""Fungsi murni service usulan massal: diff dan normalisasi."""

from __future__ import annotations

from backend.app.services.usulan_massal import susun_diff_memori


def test_diff_nilai_baru_vs_berubah_vs_asal():
    lama = {("ISV-001", 2024, "realisasi"): 1.0, ("ISV-001", 2025, "realisasi"): 2.0}
    asal = {("ISV-001", 2025, "realisasi"): "usulan#12"}
    baru = {("ISV-001", 2024, "realisasi"): 9.0, ("ISV-001", 2025, "realisasi"): 2.0, ("ISV-002", 2024, "realisasi"): 5.0}
    diff = susun_diff_memori(lama, baru, asal)
    assert {b["id"] for b in diff["nilai_berubah"]} == {"ISV-001"}
    assert diff["nilai_berubah"][0]["asal"] is None  # ISV-001/2024 bukan berasal usulan
    assert {b["id"] for b in diff["nilai_baru"]} == {"ISV-002"}
    # Nilai 2025 sama sekali tidak muncul: lama == baru.


def test_asal_usulan_dilaporkan_tidak_diblokir():
    lama = {("ISV-001", 2025, "realisasi"): 2.0}
    asal = {("ISV-001", 2025, "realisasi"): "usulan#12"}
    baru = {("ISV-001", 2025, "realisasi"): 7.0}
    diff = susun_diff_memori(lama, baru, asal)
    assert diff["nilai_berubah"][0]["asal"] == "usulan#12"


def test_diff_kosong_bila_sama():
    diff = susun_diff_memori({("ISV-001", 2024, "realisasi"): 1.0}, {("ISV-001", 2024, "realisasi"): 1.0}, {})
    assert diff["nilai_berubah"] == [] and diff["nilai_baru"] == []
```

(Implementasi `susun_diff_memori` mengikuti tes ini: nilai 2025 pada tes pertama TIDAK muncul di kedua daftar karena `lama == baru` — perhatikan saat menulis cabang `continue`.)

- [ ] **Step 2: Tes gagal** — Run: `python -m pytest tests/unit/test_services_usulan_massal.py -v` → FAIL ImportError.

- [ ] **Step 3: Implementasi `backend/app/services/usulan_massal.py`**

Kerangka lengkap (lengkapi docstring Indonesia di tiap fungsi; pola transaksi ditiru dari `services/unggahan.py` dan `services/verifikasi.py`):

```python
"""Usulan massal operator: template, unggah + diff, dan satu keputusan verifikasi.

Satu berkas 'Pemenuhan Data' = satu unit usulan. Nilai TIDAK di-fan-out ke
`usulan_nilai`; pratinjau mem-parse arsip saat unggah dan keputusan mem-parse
ulang arsip yang sama — persis siklus `services/unggahan.py`, hanya saja
wilayahnya milik operator dan penerapannya lewat keputusan verifikator.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from datetime import UTC, datetime
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from sqlalchemy.orm import Session

from ..models import StatusVerifikasi
from ..repositories import indikator as repo_indikator
from ..repositories import nilai as repo_nilai
from ..repositories import tata_kelola as repo_tata_kelola
from . import bukti as svc_bukti
from . import unggahan as svc_unggahan

KunciNilai = tuple[str, int, str]


class BerkasTidakValid(Exception):
    """Berkas usulan massal tidak dapat diproses."""


def susun_template(session: Session, wilayah_kode: str) -> bytes:
    """Sheet tunggal bernama kode wilayah, indikator terverifikasi ter-prefill."""
    wb = Workbook()
    ws = wb.active
    ws.title = wilayah_kode
    ws.append(["ID Indikator", "Nama Indikator", "Ketersediaan Data", "Sumber Data",
               "Realisasi", None, None, None, None, "Target", None, None, None, None, None])
    ws.append([None, None, None, None, 2021, 2022, 2023, 2024, 2025, 2025, 2026, 2027, 2028, 2029, "Target 2045"])
    for item in repo_indikator.daftar_terverifikasi(session):
        ws.append([item.id_indikator, item.nama_indikator] + [None] * 13)
    buffer = BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def susun_diff_memori(
    lama: dict[KunciNilai, float],
    baru: dict[KunciNilai, float | None],
    asal: dict[KunciNilai, str | None],
) -> dict[str, Any]:
    """Diff murni: nilai baru, berubah (dengan asal bila lama berasal usulan)."""
    berubah, baru_lis = [], []
    for kunci in sorted(set(lama) | set(baru)):
        nilai_lama, nilai_baru = lama.get(kunci), baru.get(kunci)
        if nilai_lama == nilai_baru:
            continue
        baris = {"id": kunci[0], "tahun": kunci[1], "jenis": kunci[2], "lama": nilai_lama, "baru": nilai_baru}
        if kunci in lama:
            berubah.append(baris | {"asal": asal.get(kunci)})
        else:
            baru_lis.append(baris)
    return {"nilai_baru": baru_lis, "nilai_berubah": berubah}
```

Lanjutkan fungsi DB (pola dari `unggahan.susun_diff` + `verifikasi.putuskan`):

```python
def _dataset_dari_arsip(path: Path, wilayah_kode: str, nama_asli: str) -> dict[str, Any]:
    from src.etl.database import DatasetTidakValid
    from src.etl.transform.pemenuhan import transformasi_pemenuhan

    try:
        return transformasi_pemenuhan(Path(path).read_bytes(), wilayah_kode, nama_asli)
    except DatasetTidakValid as exc:
        raise BerkasTidakValid(str(exc)) from exc


def _validasi_indikator_dikenal(session: Session, dataset: dict[str, Any]) -> None:
    semua_id = {b["id"] for b in dataset["nilai"]} | {b["id"] for b in dataset["ketersediaan"]}
    asing = sorted(iid for iid in semua_id if not repo_indikator.ada(session, iid))
    if asing:
        raise BerkasTidakValid(f"ID indikator tidak dikenal: {', '.join(asing)}")


def unggah(
    session: Session,
    *,
    isi: bytes,
    nama_asli: str,
    wilayah_kode: str,
    pengusul_id: int,
    lampiran: Sequence[svc_bukti.Lampiran],
) -> dict[str, Any]:
    arsip = svc_unggahan.arsipkan(isi)
    dataset = _dataset_dari_arsip(arsip, wilayah_kode, nama_asli)
    _validasi_indikator_dikenal(session, dataset)

    lama: dict[KunciNilai, float] = {}
    asal: dict[KunciNilai, str | None] = {}
    for baris in repo_nilai.semua_nilai_wilayah(session, wilayah_kode):
        kunci = (baris.id_indikator, baris.tahun, baris.jenis)
        lama[kunci] = baris.nilai
        if baris.usulan_id:
            asal[kunci] = f"usulan#{baris.usulan_id}"
    baru = {(b["id"], b["tahun"], b["jenis"]): b["nilai"] for b in dataset["nilai"]}
    diff = susun_diff_memori(lama, baru, asal)
    diff["ketersediaan_baru"] = dataset["ketersediaan"]
    diff["wilayah"] = wilayah_kode
    diff["ringkasan"] = {
        "baris": len({b["id"] for b in dataset["nilai"]} | {b["id"] for b in dataset["ketersediaan"]}),
        "nilai": len(baru),
        "berubah": len(diff["nilai_berubah"]),
        "ketersediaan": len(dataset["ketersediaan"]),
    }

    massal = repo_tata_kelola.catat_usulan_massal(
        session,
        pengusul_id=pengusul_id,
        wilayah_kode=wilayah_kode,
        nama_file_asli=nama_asli,
        path_arsip=str(arsip),
        checksum_sha256=sha256(isi).hexdigest(),
    )
    for berkas in lampiran:
        siap = svc_bukti.simpan(f"massal-{massal.id}", berkas.nama_file, berkas.isi, berkas.mime_type)
        repo_tata_kelola.catat_bukti_massal(
            session,
            massal_id=massal.id,
            nama_file=siap.nama_file,
            path_file=str(siap.path_file),
            mime_type=siap.mime_type,
            ukuran=siap.ukuran,
            checksum_sha256=siap.checksum_sha256,
        )
    massal.ringkasan_diff = json.dumps(diff, ensure_ascii=False)
    repo_tata_kelola.catat_aktivitas(
        session,
        pengguna_id=pengusul_id,
        aksi="KIRIM_USULAN_MASSAL",
        objek_tipe="usulan_massal",
        objek_id=str(massal.id),
        detail={"wilayah": wilayah_kode, "nilai": diff["ringkasan"]["nilai"]},
    )
    session.commit()
    return {"id": massal.id, "diff": diff}
```

PERHATIAN pada `svc_bukti.simpan`: baca `backend/app/services/bukti.py` — signature-nya `simpan(usulan_id, nama_file, isi, mime_type)` dan folder tujuannya turun dari id. Bila ia hanya menerima `int`, tambahkan parameter `prefiks: str = ""` di `svc_bukti.simpan` (perubahan kecil + satu tes unit baru: berkas tersimpan di subfolder `massal-{id}`); jangan menimpa perilaku pemanggil lama.

`putuskan` (satu transaksi — pola `verifikasi.putuskan`):

```python
def putuskan(session, massal, *, keputusan, alasan, verifikator_id) -> None:
    waktu = datetime.now(UTC)
    if keputusan == StatusVerifikasi.DISETUJUI:
        dataset = _dataset_dari_arsip(massal.path_arsip, massal.wilayah_kode, massal.nama_file_asli)
        _validasi_indikator_dikenal(session, dataset)
        for b in dataset["nilai"]:
            repo_nilai.upsert(
                session, id_indikator=b["id"], wilayah_kode=massal.wilayah_kode, tahun=b["tahun"],
                jenis=b["jenis"], periode=None, nilai=b["nilai"], label_periode=None, sumber=b["sumber"],
                usulan_id=None, status_verifikasi=StatusVerifikasi.DISETUJUI, diverifikasi_pada=waktu,
            )
            repo_tata_kelola.catat_perubahan(
                session, pengguna_id=verifikator_id, id_indikator=b["id"],
                field=f"nilai:{b['tahun']}:{b['jenis']}", nilai_lama=None, nilai_baru=str(b["nilai"]),
                sumber_perubahan="unggah_massal", referensi_id=str(massal.id),
            )
        for k in dataset["ketersediaan"]:
            repo_tata_kelola.upsert_ketersediaan_wilayah(
                session, id_indikator=k["id"], wilayah_kode=massal.wilayah_kode,
                status=k["status"], sumber=k["sumber"], waktu=waktu,
            )
    repo_tata_kelola.putuskan_usulan_massal(massal, keputusan=keputusan, alasan=alasan, verifikator_id=verifikator_id, waktu=waktu)
    repo_tata_kelola.catat_aktivitas(
        session, pengguna_id=verifikator_id,
        aksi="SETUJUI_USULAN_MASSAL" if keputusan == StatusVerifikasi.DISETUJUI else "TOLAK_USULAN_MASSAL",
        objek_tipe="usulan_massal", objek_id=str(massal.id),
        detail={"wilayah": massal.wilayah_kode, "alasan": alasan},
    )
    session.commit()
```

`riwayat` dan `detail` (muatan respons disusun di service, bukan router — aturan arsitektur):

```python
def riwayat(session: Session, *, pengusul_id: int | None) -> dict[str, Any]:
    return {
        "data": [
            {
                "id": massal.id,
                "wilayah_kode": massal.wilayah_kode,
                "nama_file_asli": massal.nama_file_asli,
                "status": massal.status,
                "diunggah_pada": massal.dibuat_pada,
                "diputus_pada": massal.diputus_pada,
                "jumlah_bukti": len(repo_tata_kelola.daftar_bukti_massal(session, massal.id)),
                "oleh": username,
            }
            for massal, username in repo_tata_kelola.daftar_usulan_massal(session, pengusul_id=pengusul_id)
        ]
    }


def detail(session: Session, massal_id: int) -> dict[str, Any] | None:
    massal = repo_tata_kelola.ambil_usulan_massal(session, massal_id)
    if massal is None:
        return None
    diff = json.loads(massal.ringkasan_diff or "{}")
    return {
        "id": massal.id,
        "wilayah_kode": massal.wilayah_kode,
        "nama_file_asli": massal.nama_file_asli,
        "status": massal.status,
        "alasan_penolakan": massal.alasan_penolakan,
        "diff": diff,
    }
```

Periksa signature `repo_nilai.upsert` di `repositories/nilai.py` dan cocokkan nama parameter persis (contoh di atas meniru pemanggilan di `services/verifikasi.py:96-109`).

- [ ] **Step 4: Tes unit lulus** — Run: `python -m pytest tests/unit/test_services_usulan_massal.py -v` → PASS.

- [ ] **Step 5: Tes integrasi alur penuh**

`tests/integrasi/test_service_usulan_massal.py` — helper workbook disalin dari `tests/etl/test_pemenuhan_parser.py`, fixture `sesi` dari Task 4:

```python
def _lampiran():
    return [svc_bukti.Lampiran(nama_file="b.pdf", isi=b"%PDF-faux", mime_type="application/pdf")]


def test_unggah_mencatat_batch_dan_diff(sesi):
    hasil = svc.unggah(
        sesi, isi=_workbook(), nama_asli="pemenuhan.xlsx",
        wilayah_kode="6501", pengusul_id=3, lampiran=_lampiran(),
    )
    assert hasil["diff"]["ringkasan"]["nilai"] >= 1
    assert repo.ambil_usulan_massal(sesi, hasil["id"]).status == "MENUNGGU_VERIFIKASI"
    assert len(repo.daftar_bukti_massal(sesi, hasil["id"])) == 1


def test_setujui_memuat_nilai_dan_ketersediaan(sesi):
    hasil = svc.unggah(sesi, isi=_workbook(), nama_asli="p.xlsx", wilayah_kode="6501", pengusul_id=3, lampiran=_lampiran())
    svc.putuskan(sesi, repo.ambil_usulan_massal(sesi, hasil["id"]), keputusan="DISETUJUI", alasan=None, verifikator_id=2)

    nilai = {(b.id_indikator, b.tahun, b.jenis): b.nilai for b in repo_nilai.semua_nilai_wilayah(sesi, "6501")}
    assert nilai[("ISV-001", 2024, "realisasi")] == 209.057  # sesuai berkas sintetis
    ket = sesi.get(KetersediaanWilayah, ("ISV-001", "6501"))
    assert ket.status == "TERSEDIA"


def test_batch_kedua_mengoreksi_nilai_pertama(sesi):
    pertama = svc.unggah(sesi, isi=_workbook(nilai_2024=209.057), nama_asli="a.xlsx", wilayah_kode="6501", pengusul_id=3, lampiran=_lampiran())
    svc.putuskan(sesi, repo.ambil_usulan_massal(sesi, pertama["id"]), keputusan="DISETUJUI", alasan=None, verifikator_id=2)
    kedua = svc.unggah(sesi, isi=_workbook(nilai_2024=222.0), nama_asli="b.xlsx", wilayah_kode="6501", pengusul_id=3, lampiran=_lampiran())
    assert kedua["diff"]["ringkasan"]["berubah"] >= 1  # pratinjau melaporkan koreksi
    svc.putuskan(sesi, repo.ambil_usulan_massal(sesi, kedua["id"]), keputusan="DISETUJUI", alasan=None, verifikator_id=2)

    nilai = {(b.id_indikator, b.tahun): b.nilai for b in repo_nilai.semua_nilai_wilayah(sesi, "6501")}
    assert nilai[("ISV-001", 2024)] == 222.0


def test_tolak_tidak_mengubah_nilai(sesi):
    hasil = svc.unggah(sesi, isi=_workbook(), nama_asli="c.xlsx", wilayah_kode="6501", pengusul_id=3, lampiran=_lampiran())
    svc.putuskan(sesi, repo.ambil_usulan_massal(sesi, hasil["id"]), keputusan="DITOLAK", alasan="uji", verifikator_id=2)
    assert repo_nilai.semua_nilai_wilayah(sesi, "6501") == []  # benih awal tanpa nilai 6501
```

Sesuaikan: `_workbook(nilai_2024=...)` berarti helper parser diberi parameter untuk menimpa sel 2024; bila benih `db_uji` TIDAK kosong untuk wilayah 6501, ganti asersi `== []` dengan pembandingan jumlah baris sebelum/sesudah.

- [ ] **Step 6: Tes integrasi lulus** — Run: `python -m pytest tests/integrasi/test_service_usulan_massal.py -v` → PASS.

- [ ] **Step 7: Commit**

```bash
git add backend/app/services/usulan_massal.py backend/app/services/bukti.py tests/unit/test_services_usulan_massal.py tests/integrasi/test_service_usulan_massal.py
git commit -m "feat: service usulan massal - template, diff, dan penerapan satu transaksi"
```

---

### Task 6: Skema, router, dan pendaftaran

**Files:**
- Create: `backend/app/schemas/usulan_massal.py`
- Create: `backend/app/routers/usulan_massal.py`
- Modify: `backend/app/routers/__init__.py` (tambah `usulan_massal.router`)
- Test: `tests/api/test_usulan_massal.py`

**Interfaces:**
- Consumes: service Task 5, `wajib_peran`, `svc_verifikasi.periksa_keputusan`, repo Task 4.
- Produces: 7 endpoint sesuai spec §7.

- [ ] **Step 1: Skema `backend/app/schemas/usulan_massal.py`**

```python
"""Skema respons usulan massal (kontrak OpenAPI)."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class NilaiMassalBaru(BaseModel):
    id: str
    tahun: int
    jenis: str
    nilai: float


class NilaiMassalBerubah(NilaiMassalBaru):
    lama: float | None = None
    asal: str | None = None


class KetersediaanMassal(BaseModel):
    id: str
    status: str
    sumber: str | None = None


class RingkasanMassal(BaseModel):
    baris: int
    nilai: int
    berubah: int
    ketersediaan: int


class DiffMassal(BaseModel):
    wilayah: str
    nilai_baru: list[NilaiMassalBaru]
    nilai_berubah: list[NilaiMassalBerubah]
    ketersediaan_baru: list[KetersediaanMassal]
    ringkasan: RingkasanMassal


class MassalDibuatResponse(BaseModel):
    id: int
    diff: DiffMassal


class RiwayatMassal(BaseModel):
    id: int
    wilayah_kode: str
    nama_file_asli: str
    status: str
    diunggah_pada: datetime | None = None
    diputus_pada: datetime | None = None
    jumlah_bukti: int = 0
    oleh: str | None = None


class DaftarMassalResponse(BaseModel):
    data: list[RiwayatMassal]


class DetailMassalResponse(BaseModel):
    id: int
    wilayah_kode: str
    nama_file_asli: str
    status: str
    alasan_penolakan: str | None = None
    diff: DiffMassal


class BuktiMassalItem(BaseModel):
    id: int
    nama_file: str
    mime_type: str | None = None
    ukuran: int


class DaftarBuktiMassalResponse(BaseModel):
    data: list[BuktiMassalItem]
```

- [ ] **Step 2: Router `backend/app/routers/usulan_massal.py`**

Pola ditiru dari `routers/usulan.py` + `routers/unggahan.py` (konteks lengkap ada di kedua berkas itu — baca dulu):

```python
"""Endpoint usulan massal operator: template, unggah, riwayat, verifikasi."""

from __future__ import annotations

from io import BytesIO
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..deps import get_session, id_terautentikasi, wajib_peran
from ..models import Peran
from ..repositories import tata_kelola as repo_tata_kelola
from ..repositories.pengguna import ProfilPengguna
from ..schemas.umum import StatusResponse
from ..schemas.usulan_massal import (
    DaftarBuktiMassalResponse,
    DaftarMassalResponse,
    DetailMassalResponse,
    MassalDibuatResponse,
)
from ..services import bukti as svc_bukti
from ..services import usulan_massal as svc
from ..services import verifikasi as svc_verifikasi

router = APIRouter(prefix="/api/v1/usulan-massal", tags=["usulan-massal"])

hanya_operator = wajib_peran(Peran.OPERATOR)
boleh_melihat = wajib_peran(Peran.ADMIN, Peran.OPERATOR, Peran.VERIFIKATOR)
boleh_memutuskan = wajib_peran(Peran.VERIFIKATOR)
```

Endpoint (isi fungsi mengikuti pola `routers/usulan.py` — validasi di service/HTTPException, tanpa `select()`):

1. `GET /template` → `FileResponse(BytesIO(svc.susun_template(session, pengguna.wilayah_kode)), filename=f"pemenuhan-{wilayah}.xlsx", media_type=...)`. Dep `hanya_operator`; `wilayah_kode` NULL → 422.
2. `POST /` multipart: `berkas: UploadFile = File(...)`, `bukti: list[UploadFile] | None = File(None)` → tolak 422 bila `not bukti` ("Bukti pendukung wajib dilampirkan"); cek `svc_unggahan.berekstensi_excel`/`ukuran_wajar` (impor `services.unggahan`); `pengguna.wilayah_kode` NULL → 422; panggil `svc.unggah(...)`; tangkap `svc.BerkasTidakValid` → 422. `response_model=MassalDibuatResponse`.
3. `GET /` → `svc.riwayat(session, pengusul_id=pengguna.id if pengguna.peran == Peran.OPERATOR else None)`; verifikator non-provinsi dikosongkan (pola `routers/usulan.py:100-109`). `response_model=DaftarMassalResponse`.
4. `GET /{massal_id}` → 404 bila tak ada; operator hanya miliknya (pola `_usulan_dapat_diakses`). `response_model=DetailMassalResponse`.
5. `GET /{massal_id}/bukti` dan `GET /{massal_id}/bukti/{bukti_id}` → pola `routers/usulan.py:121-152` dengan repo massal.
6. `POST /{massal_id}/verifikasi` `keputusan: str = Form(...)`, `alasan: str | None = Form(None)` → `ambil_usulan_massal_menunggu` (404), `svc_verifikasi.periksa_keputusan(...)` dengan `pengusul_id=massal.pengusul_id` (HTTPException bila Penolakan), `svc.putuskan(...)`, kembalikan `{"status": keputusan}` `response_model=StatusResponse`.

Daftarkan `usulan_massal.router` di `backend/app/routers/__init__.py` setelah `unggahan.router`.

- [ ] **Step 3: Tes API `tests/api/test_usulan_massal.py`**

Pola dari `tests/api/test_unggahan.py`: helper `_workbook(wilayah="6501")` membangun berkas kotor (salin dari tes parser Task 2, tambah baris ISV-002 tanpa nilai), helper:

```python
def _unggah(client, auth, isi, bukti=("b.pdf", b"%PDF-faux", "application/pdf")):
    return client.post(
        "/api/v1/usulan-massal",
        files=[
            ("berkas", ("pemenuhan.xlsx", isi, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")),
            ("bukti", bukti),
        ],
        headers=auth,
    )


def test_tanpa_token_ditolak(client):
    assert client.get("/api/v1/usulan-massal").status_code == 403


def test_admin_tidak_bisa_unggah_massal(client, auth):
    assert _unggah(client, auth, _workbook()).status_code == 403


def test_operator_unduh_template(client, auth_operator):
    r = client.get("/api/v1/usulan-massal/template", headers=auth_operator)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("application/vnd.openxmlformats")


def test_unggah_tanpa_bukti_ditolak_422(client, auth_operator):
    r = client.post(
        "/api/v1/usulan-massal",
        files={"berkas": ("p.xlsx", _workbook(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers=auth_operator,
    )
    assert r.status_code == 422
    assert "bukti" in r.json()["detail"].lower()


def test_unggah_mengembalikan_diff_dan_status_menunggu(client, auth_operator):
    r = _unggah(client, auth_operator, _workbook())
    assert r.status_code == 200, r.text
    body = r.json()
    assert isinstance(body["id"], int)
    assert body["diff"]["ringkasan"]["nilai"] >= 1
    assert body["diff"]["wilayah"] == "6501"
    detail = client.get(f"/api/v1/usulan-massal/{body['id']}", headers=auth_operator).json()
    assert detail["status"] == "MENUNGGU_VERIFIKASI"


def test_sheet_wilayah_lain_tidak_diproses(client, auth_operator):
    r = _unggah(client, auth_operator, _workbook(wilayah="6502"))
    assert r.status_code == 422
    assert "6501" in r.json()["detail"]


def test_operator_tidak_bisa_memutus(client, auth_operator):
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    r = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_operator,
    )
    assert r.status_code == 403


def test_verifikator_menyetujui_lalu_kedua_kali_404(client, auth_operator, auth_verifikator):
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    r = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_verifikator,
    )
    assert r.status_code == 200, r.text
    assert r.json() == {"status": "DISETUJUI"}

    # Nilai wilayah 6501 kini terlihat — cocokkan bentuk param dengan router explorer.
    detail = client.get("/api/v1/indikator-explorer/ISV-001", params={"wilayah": "6501"})
    assert detail.status_code == 200

    ulang = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DISETUJUI"},
        headers=auth_verifikator,
    )
    assert ulang.status_code == 404


def test_tolak_tidak_mengubah_nilai(client, auth_operator, auth_verifikator):
    massal_id = _unggah(client, auth_operator, _workbook()).json()["id"]
    r = client.post(
        f"/api/v1/usulan-massal/{massal_id}/verifikasi",
        data={"keputusan": "DITOLAK", "alasan": "angka tidak cocok dengan publikasi"},
        headers=auth_verifikator,
    )
    assert r.status_code == 200
    detail = client.get(f"/api/v1/usulan-massal/{massal_id}", headers=auth_operator).json()
    assert detail["status"] == "DITOLAK"
    assert detail["alasan_penolakan"]


def test_daftar_massal_operator_hanya_miliknya(client, auth, auth_operator):
    _unggah(client, auth_operator, _workbook())
    milik = client.get("/api/v1/usulan-massal", headers=auth_operator).json()["data"]
    assert len(milik) == 1
    semua = client.get("/api/v1/usulan-massal", headers=auth).json()["data"]
    assert len(semua) >= len(milik)  # admin melihat seluruh antrean
```

Buat fixture `auth_verifikator` di `tests/api/conftest.py` (salin `auth_operator`, ganti `username="verifikator.65"` — akunnya sudah dibenihkan di conftest baris 162).

Sesuaikan dua hal setelah membaca kode nyata: (1) bentuk query param endpoint explorer (`params={"wilayah": "6501"}` di atas adalah dugaan — verifikasi di `routers/explorer.py`), (2) service `riwayat` harus mengisi kolom `oleh` (username dari join repo) supaya skema `RiwayatMassal` konsisten.

- [ ] **Step 4: Jalankan seluruh tes API + kontrak + arsitektur**

Run: `python -m pytest tests/api/test_usulan_massal.py tests/api/test_kontrak_openapi.py tests/unit/test_arsitektur.py -v`
Expected: PASS semua — termasuk kontrak `response_model` dan aturan lapisan atas berkas baru.

- [ ] **Step 5: Commit**

```bash
git add backend/app/schemas/usulan_massal.py backend/app/routers/ tests/api/test_usulan_massal.py tests/api/conftest.py
git commit -m "feat: endpoint usulan massal dengan satu keputusan verifikasi"
```

---

### Task 7: Frontend — kartu import massal + form jenis target

**Files:**
- Modify: `frontend/src/api/endpoints.js`
- Create: `frontend/src/components/admin/ImportMassal.jsx`
- Modify: `frontend/src/pages/AdminPage.jsx` (pasang komponen)
- Modify: `frontend/src/components/admin/OperatorFlow.jsx` (pilihan jenis untuk operator)
- Test: `frontend/src/components/admin/ImportMassal.test.jsx`

**Interfaces:**
- Consumes: endpoint Task 6; `useToken`/`profilSaya` pola AdminPage.
- Produces: `ImportMassal` komponen default export.

- [ ] **Step 1: Endpoints** — tambah di `frontend/src/api/endpoints.js` bagus tata kelola:

```javascript
/* --- usulan massal --------------------------------------------------------- */
export const unduhTemplateMassal = () =>
  requestMentah(`${V1}/usulan-massal/template`, {autentikasi: 'wajib'})
export const unggahUsulanMassal = form =>
  request(`${V1}/usulan-massal`, {method: 'POST', body: form, ...wajib})
export const daftarUsulanMassal = () => request(`${V1}/usulan-massal`, wajib)
export const detailUsulanMassal = id => request(`${V1}/usulan-massal/${id}`, wajib)
export const buktiUsulanMassal = id => request(`${V1}/usulan-massal/${id}/bukti`, wajib)
export const berkasBuktiMassal = (massalId, buktiId) =>
  requestMentah(`${V1}/usulan-massal/${massalId}/bukti/${buktiId}`)
export const verifikasiUsulanMassal = (id, form) =>
  request(`${V1}/usulan-massal/${id}/verifikasi`, {method: 'POST', body: form, ...wajib})
```

Periksa `requestMentah` di `api/client.js` menerima opsi kedua; sesuaikan bila signature-nya berbeda (baca dulu).

- [ ] **Step 2: Komponen `ImportMassal.jsx`**

Struktur (fungsi, tanpa class; ikuti gaya `UnggahExcelPanel.jsx` — baca dulu berkas itu dan `SubmissionTable.jsx`):

- Props: `{me, notify, notifyOk, refresh}` dari AdminPage.
- Operator (`me.peran === 'OPERATOR'`): tombol "Unduh Template" (panggil `unduhTemplateMassal`, blob → `URL.createObjectURL` → klik programatik, pola `openEvidence` AdminPage:94-100); form unggah `berkas` + `bukti` (multi, `required`); daftar riwayat miliknya (`daftarUsulanMassal`) dengan status + ringkasan + alasan penolakan.
- Verifikator (`me.peran === 'VERIFIKATOR'` && provinsi): tabel antrean MENUNGGU_VERIFIKASI; baris klik → `detailUsulanMassal(id)` pratinjau diff (tabel kecil nilai_baru/nilai_berubah + badge `asal`); tombol Setujui/Tolak (`prompt` alasan — pola `decide` AdminPage:102-113) → `verifikasiUsulanMassal`.
- Tes vitest `ImportMassal.test.jsx`: mock `../api/endpoints` (pola mock di `AdminPage.test.jsx` — baca dulu), render dua peran, asersi tombol unduh muncul untuk operator, tombol keputusan untuk verifikator, unggah tanpa bukti menampilkan pesan wajib.

- [ ] **Step 3: Pasang di `AdminPage.jsx`** — impor dan render `<ImportMassal me={me} notify={notify} notifyOk={notifyOk} refresh={refresh}/>` di ruang kerja, di samping `<UnggahExcelPanel>` (temukan posisinya dengan grep `UnggahExcelPanel` di berkas itu).

- [ ] **Step 4: Form satuan buka jenis target** — di `OperatorFlow.jsx`, cari select/kontrol `jenis` (grep `jenis`); bila operator sebelumnya dikunci ke realisasi (disabled/hidden opsi target), buka keduanya. Bila kontrol `jenis` memang belum ada untuk operator, tambahkan select `realisasi|target` yang mengirim field `jenis` ke `kirimUsulan`.

- [ ] **Step 5: Tes frontend + build**

Run: `cd frontend && pnpm test && pnpm lint && pnpm build`
Expected: semua PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/
git commit -m "feat: antarmuka import massal operator dan usulan target"
```

---

### Task 8: Verifikasi penuh

- [ ] `python -m pytest --cov=backend/app --cov=src --cov-fail-under=80` → hijau, cakupan ≥ 80%.
- [ ] `ruff check . && ruff format --check . && mypy backend src` → bersih.
- [ ] `python -m alembic -c backend/alembic.ini upgrade head && python -m alembic -c backend/alembic.ini downgrade -1 && python -m alembic -c backend/alembic.ini upgrade head` → naik-turun sukses.
- [ ] `cd frontend && pnpm lint && pnpm test && pnpm build` → bersih.
- [ ] Perbaiki semua temuan, commit perbaikan (`fix: ...`), lalu push.

## Checklis spek ↔ rencana

| Spek | Tugas |
|---|---|
| §3.1 tiga tabel | Task 1 |
| §3.2 upsert nilai batch | Task 5 `putuskan` |
| §3.3 struktur diff | Task 5 `susun_diff_memori` |
| §4 alur + validasi keras | Task 2 + Task 5 + Task 6 |
| §5 parser + workbook.yaml | Task 2 |
| §6 aturan target operator | Task 3 |
| §7 tujuh endpoint | Task 6 |
| §8 frontend | Task 7 |
| §9 testing | tersebar di tiap tugas + Task 8 |
