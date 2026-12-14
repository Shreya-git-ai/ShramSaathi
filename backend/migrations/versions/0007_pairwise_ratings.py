"""Allow an employer to rate each accepted worker on a completed job."""
from alembic import op
import sqlalchemy as sa

revision = "0007_pairwise_ratings"
down_revision = "0006_state_constraints"
branch_labels = None
depends_on = None


def upgrade():
    op.drop_constraint("uq_rating_job_from_user", "ratings", type_="unique")
    op.create_unique_constraint("uq_rating_job_from_to_user", "ratings", ["job_id", "from_user_id", "to_user_id"])


def downgrade():
    bind = op.get_bind()
    duplicate = bind.execute(sa.text("SELECT 1 FROM ratings GROUP BY job_id, from_user_id HAVING COUNT(*) > 1 LIMIT 1")).first()
    if duplicate:
        raise RuntimeError("Cannot restore one-rating-per-author constraint; pairwise ratings already exist")
    op.drop_constraint("uq_rating_job_from_to_user", "ratings", type_="unique")
    op.create_unique_constraint("uq_rating_job_from_user", "ratings", ["job_id", "from_user_id"])
