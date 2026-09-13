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
