"""Constrain persisted lifecycle values and numeric bounds."""
from alembic import op

revision = "0006_state_constraints"
down_revision = "0005_verification_status"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("jobs") as batch:
        batch.create_check_constraint("ck_jobs_status", "status IN ('open','in_progress','completed','cancelled')")
        batch.create_check_constraint("ck_jobs_pay_capacity", "wage > 0 AND workers_needed > 0")
    with op.batch_alter_table("job_applications") as batch:
        batch.create_check_constraint("ck_job_applications_status", "status IN ('pending','accepted','rejected','withdrawn')")
    with op.batch_alter_table("hiring_requests") as batch:
        batch.create_check_constraint("ck_hiring_requests_status", "status IN ('pending','accepted','rejected')")
    with op.batch_alter_table("ratings") as batch:
        batch.create_check_constraint("ck_ratings_stars", "stars >= 1 AND stars <= 5")
    with op.batch_alter_table("complaints") as batch:
        batch.create_check_constraint("ck_complaints_status", "status IN ('open','resolved')")


def downgrade():
    with op.batch_alter_table("complaints") as batch:
        batch.drop_constraint("ck_complaints_status", type_="check")
    with op.batch_alter_table("ratings") as batch:
        batch.drop_constraint("ck_ratings_stars", type_="check")
    with op.batch_alter_table("hiring_requests") as batch:
        batch.drop_constraint("ck_hiring_requests_status", type_="check")
    with op.batch_alter_table("job_applications") as batch:
        batch.drop_constraint("ck_job_applications_status", type_="check")
    with op.batch_alter_table("jobs") as batch:
        batch.drop_constraint("ck_jobs_pay_capacity", type_="check")
        batch.drop_constraint("ck_jobs_status", type_="check")
