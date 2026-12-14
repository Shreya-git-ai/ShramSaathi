"""Persist worker job dismissals."""
from alembic import op
import sqlalchemy as sa

revision = "0003_job_dismissals"
down_revision = "0002_jobs_and_trust"
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("job_dismissals", sa.Column("id",sa.Integer(),primary_key=True),sa.Column("job_id",sa.Integer(),sa.ForeignKey("jobs.id",ondelete="CASCADE"),nullable=False),sa.Column("worker_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.UniqueConstraint("job_id","worker_id",name="uq_job_worker_dismissal"))
    op.create_index("ix_job_dismissals_job_id","job_dismissals",["job_id"])
    op.create_index("ix_job_dismissals_worker_id","job_dismissals",["worker_id"])

def downgrade():
    op.drop_table("job_dismissals")
