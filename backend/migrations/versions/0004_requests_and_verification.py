"""Add explicit hiring requests."""
from alembic import op
import sqlalchemy as sa

revision = "0004_requests_and_verification"
down_revision = "0003_job_dismissals"
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("hiring_requests",sa.Column("id",sa.Integer(),primary_key=True),sa.Column("job_id",sa.Integer(),sa.ForeignKey("jobs.id",ondelete="CASCADE"),nullable=False),sa.Column("worker_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("status",sa.String(20),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False),sa.UniqueConstraint("job_id","worker_id",name="uq_hiring_request_job_worker"))
    op.create_index("ix_hiring_requests_job_id","hiring_requests",["job_id"])
    op.create_index("ix_hiring_requests_worker_id","hiring_requests",["worker_id"])

def downgrade():
    op.drop_table("hiring_requests")
