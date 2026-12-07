"""Create authentication and role profile tables."""
from alembic import op
import sqlalchemy as sa

revision = "0001_auth_schema"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("users", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("full_name", sa.String(120), nullable=False), sa.Column("email", sa.String(254), nullable=False), sa.Column("phone", sa.String(20), nullable=False), sa.Column("hashed_password", sa.String(255), nullable=False), sa.Column("role", sa.String(12), nullable=False), sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()), sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.false()), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False), sa.UniqueConstraint("email", name="uq_users_email"), sa.UniqueConstraint("phone", name="uq_users_phone"))
    op.create_index("ix_users_email", "users", ["email"]); op.create_index("ix_users_role", "users", ["role"]); op.create_index("ix_users_role_active", "users", ["role", "is_active"])
    op.create_table("worker_profiles", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True), sa.Column("location", sa.String(160), nullable=False), sa.Column("primary_skill", sa.String(80), nullable=False), sa.Column("skills", sa.JSON(), nullable=False), sa.Column("experience", sa.String(500), nullable=False), sa.Column("availability", sa.String(120), nullable=False)); op.create_index("ix_worker_profiles_user_id", "worker_profiles", ["user_id"])
    op.create_table("employer_profiles", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True), sa.Column("business_name", sa.String(160), nullable=False), sa.Column("business_location", sa.String(160), nullable=False), sa.Column("description", sa.Text(), nullable=False), sa.Column("verification_status", sa.String(20), nullable=False)); op.create_index("ix_employer_profiles_user_id", "employer_profiles", ["user_id"])
    op.create_table("refresh_sessions", sa.Column("jti", sa.String(36), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False)); op.create_index("ix_refresh_sessions_user_id", "refresh_sessions", ["user_id"]); op.create_index("ix_refresh_sessions_expires_at", "refresh_sessions", ["expires_at"])

def downgrade():
    op.drop_table("refresh_sessions"); op.drop_table("employer_profiles"); op.drop_table("worker_profiles"); op.drop_table("users")
