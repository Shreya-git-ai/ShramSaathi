"""Persist jobs, applications, ratings and complaints."""
from alembic import op
import sqlalchemy as sa

revision = "0002_jobs_and_trust"
down_revision = "0001_auth_schema"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("worker_profiles", sa.Column("latitude", sa.Float(), nullable=True))
    op.add_column("worker_profiles", sa.Column("longitude", sa.Float(), nullable=True))
    op.add_column("worker_profiles", sa.Column("max_travel_km", sa.Integer(), server_default="20", nullable=False))
    op.add_column("worker_profiles", sa.Column("expected_wage", sa.Integer(), server_default="700", nullable=False))
    op.add_column("employer_profiles", sa.Column("latitude", sa.Float(), nullable=True))
    op.add_column("employer_profiles", sa.Column("longitude", sa.Float(), nullable=True))
    op.create_table("jobs", sa.Column("id",sa.Integer(),primary_key=True),sa.Column("employer_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("title",sa.String(160),nullable=False),sa.Column("description",sa.Text(),nullable=False),sa.Column("skills",sa.JSON(),nullable=False),sa.Column("location",sa.String(160),nullable=False),sa.Column("latitude",sa.Float()),sa.Column("longitude",sa.Float()),sa.Column("wage",sa.Integer(),nullable=False),sa.Column("start_date",sa.Date(),nullable=False),sa.Column("duration",sa.String(80),nullable=False),sa.Column("workers_needed",sa.Integer(),nullable=False),sa.Column("status",sa.String(20),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_index("ix_jobs_employer_id","jobs",["employer_id"]); op.create_index("ix_jobs_start_date","jobs",["start_date"]); op.create_index("ix_jobs_status","jobs",["status"])
    op.create_table("job_applications",sa.Column("id",sa.Integer(),primary_key=True),sa.Column("job_id",sa.Integer(),sa.ForeignKey("jobs.id",ondelete="CASCADE"),nullable=False),sa.Column("worker_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("status",sa.String(20),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False),sa.UniqueConstraint("job_id","worker_id",name="uq_job_worker_application"))
    op.create_index("ix_job_applications_job_id","job_applications",["job_id"]); op.create_index("ix_job_applications_worker_id","job_applications",["worker_id"])
    op.create_table("ratings",sa.Column("id",sa.Integer(),primary_key=True),sa.Column("job_id",sa.Integer(),sa.ForeignKey("jobs.id",ondelete="CASCADE"),nullable=False),sa.Column("from_user_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("to_user_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("stars",sa.Integer(),nullable=False),sa.Column("comment",sa.Text(),nullable=False),sa.UniqueConstraint("job_id","from_user_id",name="uq_rating_job_from_user")); op.create_index("ix_ratings_job_id","ratings",["job_id"])
    op.create_table("complaints",sa.Column("id",sa.Integer(),primary_key=True),sa.Column("user_id",sa.Integer(),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("job_id",sa.Integer(),sa.ForeignKey("jobs.id",ondelete="SET NULL")),sa.Column("category",sa.String(80),nullable=False),sa.Column("description",sa.Text(),nullable=False),sa.Column("status",sa.String(20),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False)); op.create_index("ix_complaints_user_id","complaints",["user_id"])

def downgrade():
    op.drop_table("complaints"); op.drop_table("ratings"); op.drop_table("job_applications"); op.drop_table("jobs")
    for table, col in [("worker_profiles","expected_wage"),("worker_profiles","max_travel_km"),("worker_profiles","longitude"),("worker_profiles","latitude"),("employer_profiles","longitude"),("employer_profiles","latitude")]: op.drop_column(table,col)
