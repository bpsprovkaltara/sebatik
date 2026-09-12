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
