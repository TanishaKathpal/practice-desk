"""Add atomic background job claiming function."""

from alembic import op

revision = "40601639d195"
down_revision = "30501639d194"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE OR REPLACE FUNCTION claim_next_document_job(
            worker_name TEXT
        )
        RETURNS TABLE (
            job_id UUID,
            firm_id UUID,
            client_workspace_id UUID,
            document_id UUID,
            created_by UUID
        )
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = pg_catalog, public
        AS $$
        BEGIN
            RETURN QUERY
            UPDATE public.jobs AS j
            SET
                status = 'processing',
                attempts = j.attempts + 1,
                locked_at = now(),
                locked_by = worker_name,
                updated_at = now()
            WHERE j.id = (
                SELECT candidate.id
                FROM public.jobs AS candidate
                WHERE candidate.status = 'queued'
                  AND candidate.available_at <= now()
                  AND candidate.attempts < candidate.max_attempts
                  AND candidate.job_type = 'process_document'
                ORDER BY candidate.available_at, candidate.created_at
                FOR UPDATE SKIP LOCKED
                LIMIT 1
            )
            RETURNING
                j.id,
                j.firm_id,
                j.client_workspace_id,
                j.document_id,
                j.created_by;
        END;
        $$;
    """)

    op.execute("""
        REVOKE ALL ON FUNCTION claim_next_document_job(TEXT) FROM PUBLIC;
    """)

    op.execute("""
        GRANT EXECUTE ON FUNCTION claim_next_document_job(TEXT)
        TO CURRENT_USER;
    """)


def downgrade() -> None:
    op.execute("""
        DROP FUNCTION IF EXISTS claim_next_document_job(TEXT);
    """)
