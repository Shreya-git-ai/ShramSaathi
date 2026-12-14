"""Track verification decisions separately from the verified flag."""
from alembic import op
import sqlalchemy as sa

revision = "0005_verification_status"
down_revision = "0004_requests_and_verification"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("users",sa.Column("verification_status",sa.String(20),nullable=False,server_default="pending"))
    op.execute("UPDATE users SET verification_status = CASE WHEN is_verified THEN 'verified' ELSE 'pending' END")

def downgrade(): op.drop_column("users","verification_status")
