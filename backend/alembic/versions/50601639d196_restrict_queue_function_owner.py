
"""Move queue claim function to a restricted non-login role."""

from alembic import op

revision = "50601639d196"
down_revision = "40601639d195"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_roles
                WHERE rolname = 'practice_desk_queue'
            ) THEN
                CREATE ROLE practice_desk_queue
                    NOLOGIN NOSUPERUSER BYPASSRLS;
            END IF;
        END
        $$;
    """)

    op.execute("""
        GRANT USAGE, CREATE ON SCHEMA public TO practice_desk_queue;
    """)

    op.execute("""
        GRANT SELECT, UPDATE ON TABLE public.jobs
        TO practice_desk_queue;
    """)

    # Current migration user still owns the function here.
    # Apply function permissions before transferring ownership.
    op.execute("""
        REVOKE ALL ON FUNCTION public.claim_next_document_job(TEXT)
        FROM PUBLIC;
    """)

    op.execute("""
        GRANT EXECUTE ON FUNCTION public.claim_next_document_job(TEXT)
        TO CURRENT_USER;
    """)

    # Temporarily grant membership for ownership transfer.
    op.execute("""
        GRANT practice_desk_queue TO CURRENT_USER;
    """)

    op.execute("""
        ALTER FUNCTION public.claim_next_document_job(TEXT)
        OWNER TO practice_desk_queue;
    """)

    # Remove temporary membership and schema creation privilege.
    op.execute("""
        REVOKE practice_desk_queue FROM CURRENT_USER;
    """)

    op.execute("""
        REVOKE CREATE ON SCHEMA public FROM practice_desk_queue;
    """)


def downgrade() -> None:
    # Temporarily grant membership to transfer ownership back.
    op.execute("""
        GRANT practice_desk_queue TO CURRENT_USER;
    """)

    op.execute("""
        ALTER FUNCTION public.claim_next_document_job(TEXT)
        OWNER TO CURRENT_USER;
    """)

    op.execute("""
        REVOKE practice_desk_queue FROM CURRENT_USER;
    """)

    op.execute("""
        DROP ROLE IF EXISTS practice_desk_queue;
    """)
