"""Constrain persisted lifecycle values and numeric bounds."""
from alembic import op

revision = "0006_state_constraints"
down_revision = "0005_verification_status"
branch_labels = None
depends_on = None


def upgrade():
    op.create_check_constraint("ck_jobs_status", "jobs", "status IN ('open','in_progress','completed','cancelled')")
    op.create_check_constraint("ck_jobs_pay_capacity", "jobs", "wage > 0 AND workers_needed > 0")
    op.create_check_constraint("ck_job_applications_status", "job_applications", "status IN ('pending','accepted','rejected','withdrawn')")
    op.create_check_constraint("ck_hiring_requests_status", "hiring_requests", "status IN ('pending','accepted','rejected')")
    op.create_check_constraint("ck_ratings_stars", "ratings", "stars >= 1 AND stars <= 5")
    op.create_check_constraint("ck_complaints_status", "complaints", "status IN ('open','resolved')")


def downgrade():
    op.drop_constraint("ck_complaints_status", "complaints", type_="check")
    op.drop_constraint("ck_ratings_stars", "ratings", type_="check")
    op.drop_constraint("ck_hiring_requests_status", "hiring_requests", type_="check")
    op.drop_constraint("ck_job_applications_status", "job_applications", type_="check")
    op.drop_constraint("ck_jobs_pay_capacity", "jobs", type_="check")
    op.drop_constraint("ck_jobs_status", "jobs", type_="check")
