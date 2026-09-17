"""Waktu pembaruan nilai: keterangan pembaru di halaman Validitas.

Nilai yang dimuat admin/ETL tidak melewati alur verifikasi, jadi
`diverifikasi_pada`-nya NULL dan kolom Update di halaman Validitas menampilkan
"Belum ada pembaruan" padahal nilainya ada. Kolom ini menyimpan kapan baris
nilai terakhir ditulis, terlepas dari jalur verifikasi. Baris lama terisi
waktu migrasi karena tanggal aslinya tidak pernah tercatat.

Revision ID: 0007_diperbarui_pada
Revises: 0006_penolakan_unggahan
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0007_diperbarui_pada"
down_revision = "0006_penolakan_unggahan"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("nilai_indikator") as batch:
        batch.add_column(
            sa.Column(
                "diperbarui_pada",
                sa.DateTime(timezone=True),
                server_default=sa.text("(CURRENT_TIMESTAMP)"),
                nullable=False,
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("nilai_indikator") as batch:
        batch.drop_column("diperbarui_pada")
