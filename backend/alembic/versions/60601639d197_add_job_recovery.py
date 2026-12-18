
"""Add stale job recovery and retry handling."""

from alembic import op

revision = "60601639d197"
down_revision = "50601639d196"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE OR REPLACE FUNCTION public.recover_stale_document_jobs()
        RETURNS INTEGER
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = pg_catalog, public
        AS $$
        DECLARE
            recovered_count INTEGER;
        BEGIN
            UPDATE public.jobs
            SET
                status = CASE
                    WHEN attempts >= max_attempts THEN 'failed'
                    ELSE 'queued'
                END,
                last_error = 'Worker lease expired; job recovered.',
                locked_at = NULL,
                locked_by = NULL,
                available_at = CASE
                    WHEN attempts >= max_attempts THEN available_at
                    ELSE now() + make_interval(
                        secs => LEAST(300, 10 * GREATEST(attempts, 1))
                    )
                END,
                completed_at = CASE
                    WHEN attempts >= max_attempts THEN now()
                    ELSE NULL
                END,
                updated_at = now()
            WHERE status = 'processing'
              AND locked_at < now() - INTERVAL '5 minutes';

            GET DIAGNOSTICS recovered_count = ROW_COUNT;
            RETURN recovered_count;
        END;
        $$;
    """)

    # Temporarily grant schema CREATE permission for ownership transfer.
    op.execute("""
        GRANT CREATE ON SCHEMA public TO practice_desk_queue;
    """)

    op.execute("""
        GRANT practice_desk_queue TO CURRENT_USER;
    """)

    op.execute("""
        ALTER FUNCTION public.recover_stale_document_jobs()
        OWNER TO practice_desk_queue;
    """)

    op.execute("""
        REVOKE practice_desk_queue FROM CURRENT_USER;
    """)

    # Remove temporary schema permission.
    op.execute("""
        REVOKE CREATE ON SCHEMA public FROM practice_desk_queue;
    """)

    op.execute("""
        REVOKE ALL ON FUNCTION public.recover_stale_document_jobs()
        FROM PUBLIC;
    """)

    op.execute("""
        GRANT EXECUTE ON FUNCTION public.recover_stale_document_jobs()
        TO practice_desk_queue;
    """)

    op.execute("""
        GRANT EXECUTE ON FUNCTION public.recover_stale_document_jobs()
        TO CURRENT_USER;
    """)


def downgrade() -> None:
    op.execute("""
        DROP FUNCTION IF EXISTS public.recover_stale_document_jobs();
    """)
