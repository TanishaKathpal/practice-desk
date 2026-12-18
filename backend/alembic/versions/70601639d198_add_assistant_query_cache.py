"""Add tenant-scoped assistant query cache."""

from alembic import op

revision = "70601639d198"
down_revision = "60601639d197"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE assistant_query_cache (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            firm_id UUID NOT NULL,
            client_workspace_id UUID NOT NULL,
            question_hash VARCHAR(64) NOT NULL,
            document_fingerprint VARCHAR(64) NOT NULL,
            answer TEXT NOT NULL,
            citations JSONB NOT NULL DEFAULT '[]'::jsonb,
            model VARCHAR(100) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

            CONSTRAINT uq_assistant_cache_key UNIQUE (
                firm_id,
                client_workspace_id,
                question_hash,
                document_fingerprint
            ),

            CONSTRAINT fk_assistant_cache_workspace
                FOREIGN KEY (client_workspace_id, firm_id)
                REFERENCES client_workspaces (id, firm_id)
                ON DELETE CASCADE
        );
    """)

    op.execute("""
        CREATE INDEX ix_assistant_cache_client_created
        ON assistant_query_cache (
            firm_id,
            client_workspace_id,
            created_at DESC
        );
    """)

    op.execute("""
        ALTER TABLE assistant_query_cache ENABLE ROW LEVEL SECURITY;
        ALTER TABLE assistant_query_cache FORCE ROW LEVEL SECURITY;
    """)

    op.execute("""
        CREATE POLICY assistant_cache_tenant_isolation
        ON assistant_query_cache
        USING (
            firm_id = NULLIF(
                current_setting('app.current_firm_id', true), ''
            )::uuid
            AND client_workspace_id = NULLIF(
                current_setting('app.current_client_id', true), ''
            )::uuid
        )
        WITH CHECK (
            firm_id = NULLIF(
                current_setting('app.current_firm_id', true), ''
            )::uuid
            AND client_workspace_id = NULLIF(
                current_setting('app.current_client_id', true), ''
            )::uuid
        );
    """)

    op.execute("""
        GRANT SELECT, INSERT, UPDATE, DELETE
        ON assistant_query_cache TO practice_desk_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS assistant_query_cache;")
