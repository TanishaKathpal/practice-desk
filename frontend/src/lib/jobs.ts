
export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface ProcessingJob {
  id: string;
  document_id: string | null;
  document_name: string | null;
  job_type: string;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  available_at: string;
  completed_at: string | null;
}

export async function listJobs(clientId: string): Promise<ProcessingJob[]> {
  const response = await fetch(
    `/api/clients/${encodeURIComponent(clientId)}/jobs`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : `Unable to load processing jobs (${response.status})`,
    );
  }

  return data as ProcessingJob[];
}
