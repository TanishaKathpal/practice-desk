"""Create auth and multi-tenant schema with composite FKs and RLS policies.

Revision ID: 0001_auth_and_tenancy
Revises:
Create Date: 2026-12-16
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_auth_and_tenancy"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
    )
    op.create_index("uq_users_email_lower", "users", [sa.text("lower(email)")], unique=True)

    op.create_table(
        "firms",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_firms"),
        sa.UniqueConstraint("slug", name="uq_firms_slug"),
    )

    op.create_table(
        "firm_memberships",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("firm_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False, server_default="accountant"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["firm_id"], ["firms.id"], name="fk_firm_memberships_firm_id_firms", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_firm_memberships_user_id_users", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_firm_memberships"),
        sa.UniqueConstraint("firm_id", "user_id", name="uq_firm_memberships_firm_user"),
        sa.UniqueConstraint("id", "firm_id", name="uq_firm_memberships_id_firm"),
    )
    op.create_index("ix_firm_memberships_user_id", "firm_memberships", ["user_id"], unique=False)

    op.create_table(
        "client_workspaces",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("firm_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("gstin", sa.String(length=32), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["users.id"],
            name="fk_client_workspaces_created_by_users",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["firm_id"],
            ["firms.id"],
            name="fk_client_workspaces_firm_id_firms",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_client_workspaces"),
        sa.UniqueConstraint("firm_id", "name", name="uq_client_workspaces_firm_name"),
        sa.UniqueConstraint("id", "firm_id", name="uq_client_workspaces_id_firm"),
    )
    op.create_index("ix_client_workspaces_firm_id", "client_workspaces", ["firm_id"], unique=False)

    op.create_table(
        "client_assignments",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("firm_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("client_workspace_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("assigned_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["assigned_by"],
            ["users.id"],
            name="fk_client_assignments_assigned_by_users",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["client_workspace_id", "firm_id"],
            ["client_workspaces.id", "client_workspaces.firm_id"],
            name="fk_client_assignments_workspace_firm",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["firm_id", "user_id"],
            ["firm_memberships.firm_id", "firm_memberships.user_id"],
            name="fk_client_assignments_membership_firm_user",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_client_assignments"),
        sa.UniqueConstraint(
            "firm_id",
            "client_workspace_id",
            "user_id",
            name="uq_client_assignments_firm_client_user",
        ),
    )
    op.create_index(
        "ix_client_assignments_user_firm",
        "client_assignments",
        ["user_id", "firm_id"],
        unique=False,
    )

    op.create_table(
        "user_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("active_firm_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("active_client_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("token_hash", sa.String(length=128), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "last_seen_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["active_client_id", "active_firm_id"],
            ["client_workspaces.id", "client_workspaces.firm_id"],
            name="fk_user_sessions_active_client_firm",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["active_firm_id"],
            ["firms.id"],
            name="fk_user_sessions_active_firm_id_firms",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_user_sessions_user_id_users", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_user_sessions"),
        sa.UniqueConstraint("token_hash", name="uq_user_sessions_token_hash"),
    )
    op.create_index("ix_user_sessions_user_id", "user_sessions", ["user_id"], unique=False)

    op.create_table(
        "audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("firm_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("actor_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("client_workspace_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("action", sa.String(length=80), nullable=False),
        sa.Column("resource_type", sa.String(length=80), nullable=False),
        sa.Column("resource_id", sa.String(length=120), nullable=True),
        sa.Column(
            "metadata_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["users.id"],
            name="fk_audit_logs_actor_user_id_users",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["firm_id"], ["firms.id"], name="fk_audit_logs_firm_id_firms", ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_audit_logs"),
    )
    op.create_index(
        "ix_audit_logs_firm_created", "audit_logs", ["firm_id", "created_at"], unique=False
    )
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"], unique=False)

    # Create unprivileged application role for strict PostgreSQL RLS enforcement
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'practice_desk_app') THEN
                CREATE ROLE practice_desk_app NOSUPERUSER NOBYPASSRLS NOREPLICATION INHERIT NOLOGIN;
            END IF;
        END
        $$;
        """
    )
    op.execute("GRANT practice_desk_app TO CURRENT_USER")
    op.execute("GRANT USAGE ON SCHEMA public TO practice_desk_app")
    op.execute(
        "GRANT SELECT, INSERT, UPDATE, DELETE ON users, firms, firm_memberships, "
        "client_workspaces, client_assignments, user_sessions, audit_logs TO practice_desk_app"
    )

    # Enable and force Row-Level Security on all tenant/user-scoped tables
    for table in (
        "firm_memberships",
        "client_workspaces",
        "client_assignments",
        "user_sessions",
        "audit_logs",
    ):
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")

    op.execute(
        """
        CREATE POLICY firm_memberships_tenant_select ON firm_memberships
            FOR SELECT
            USING (
                firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid
                OR user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
            )
        """
    )
    op.execute(
        """
        CREATE POLICY firm_memberships_tenant_insert ON firm_memberships
            FOR INSERT
            WITH CHECK (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
        """
    )
    op.execute(
        """
        CREATE POLICY firm_memberships_tenant_update ON firm_memberships
            FOR UPDATE
            USING (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
            WITH CHECK (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
        """
    )
    op.execute(
        """
        CREATE POLICY firm_memberships_tenant_delete ON firm_memberships
            FOR DELETE
            USING (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
        """
    )

    op.execute(
        """
        CREATE POLICY client_workspaces_tenant_isolation ON client_workspaces
            FOR ALL
            USING (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
            WITH CHECK (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
        """
    )

    op.execute(
        """
        CREATE POLICY client_assignments_tenant_isolation ON client_assignments
            FOR ALL
            USING (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
            WITH CHECK (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
        """
    )

    op.execute(
        """
        CREATE POLICY user_sessions_owner_isolation ON user_sessions
            FOR ALL
            USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
            WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
        """
    )

    op.execute(
        """
        CREATE POLICY audit_logs_tenant_select ON audit_logs
            FOR SELECT
            USING (firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid)
        """
    )
    op.execute(
        """
        CREATE POLICY audit_logs_tenant_insert ON audit_logs
            FOR INSERT
            WITH CHECK (
                firm_id IS NULL
                OR firm_id = NULLIF(current_setting('app.current_firm_id', true), '')::uuid
            )
        """
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS audit_logs_tenant_insert ON audit_logs")
    op.execute("DROP POLICY IF EXISTS audit_logs_tenant_select ON audit_logs")
    op.execute("DROP POLICY IF EXISTS user_sessions_owner_isolation ON user_sessions")
    op.execute("DROP POLICY IF EXISTS client_assignments_tenant_isolation ON client_assignments")
    op.execute("DROP POLICY IF EXISTS client_workspaces_tenant_isolation ON client_workspaces")
    op.execute("DROP POLICY IF EXISTS firm_memberships_tenant_delete ON firm_memberships")
    op.execute("DROP POLICY IF EXISTS firm_memberships_tenant_update ON firm_memberships")
    op.execute("DROP POLICY IF EXISTS firm_memberships_tenant_insert ON firm_memberships")
    op.execute("DROP POLICY IF EXISTS firm_memberships_tenant_select ON firm_memberships")

    op.drop_index("ix_audit_logs_action", table_name="audit_logs")
    op.drop_index("ix_audit_logs_firm_created", table_name="audit_logs")
    op.drop_table("audit_logs")

    op.drop_index("ix_user_sessions_user_id", table_name="user_sessions")
    op.drop_table("user_sessions")

    op.drop_index("ix_client_assignments_user_firm", table_name="client_assignments")
    op.drop_table("client_assignments")

    op.drop_index("ix_client_workspaces_firm_id", table_name="client_workspaces")
    op.drop_table("client_workspaces")

    op.drop_index("ix_firm_memberships_user_id", table_name="firm_memberships")
    op.drop_table("firm_memberships")

    op.drop_table("firms")

    op.drop_index("uq_users_email_lower", table_name="users")
    op.drop_table("users")
