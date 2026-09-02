"""Tabel usulan massal operator: header batch, bukti, dan ketersediaan per wilayah.

Panjang kolom kunci mengikuti definisi model yang sudah ada supaya PostgreSQL
tidak menolak foreign key-nya: `wilayah.kode` adalah String(10) dan
`indikator.id_indikator` adalah String(16).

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
        sa.Column("wilayah_kode", sa.String(length=10), nullable=False),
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
            "status IN ('MENUNGGU_VERIFIKASI','DISETUJUI','DITOLAK')",
            name="ck_usulan_massal_status",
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
        sa.Column("wilayah_kode", sa.String(length=10), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("sumber", sa.Text(), nullable=True),
        sa.Column("diubah_pada", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id_indikator", "wilayah_kode"),
        sa.ForeignKeyConstraint(["id_indikator"], ["indikator.id_indikator"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["wilayah_kode"], ["wilayah.kode"]),
    )


def downgrade() -> None:
    op.drop_table("ketersediaan_wilayah")
    op.drop_index("ix_bukti_massal", table_name="usulan_massal_bukti")
    op.drop_table("usulan_massal_bukti")
    op.drop_index("ix_usulan_massal_pengusul", table_name="usulan_massal")
    op.drop_index("ix_usulan_massal_status", table_name="usulan_massal")
    op.drop_table("usulan_massal")
