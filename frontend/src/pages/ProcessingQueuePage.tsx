
import * as React from "react";
import {
  Activity,
  CheckCircle2,
  Clock3,
  RefreshCw,
  XCircle,
  AlertCircle,
  FileText,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { listJobs, type ProcessingJob } from "@/lib/jobs";

interface ProcessingQueuePageProps {
  clientId: string;
  clientName: string;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    queued: "bg-amber-100 text-amber-800",
    processing: "bg-blue-100 text-blue-800",
    completed: "bg-emerald-100 text-emerald-800",
    failed: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[status] ?? "bg-gray-100 text-gray-700"
      }`}
    >
      {status.replace("_", " ")}
    </span>
  );
}

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function ProcessingQueuePage({
  clientId,
  clientName,
}: ProcessingQueuePageProps) {
  const [jobs, setJobs] = React.useState<ProcessingJob[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState("");
  const [filter, setFilter] = React.useState("all");

  const loadJobs = React.useCallback(async (manual = false) => {
    if (!clientId) {
      setJobs([]);
      setLoading(false);
      return;
    }

    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const result = await listJobs(clientId);
      setJobs(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load processing queue.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clientId]);

  React.useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const counts = {
    all: jobs.length,
    queued: jobs.filter((job) => job.status === "queued").length,
    processing: jobs.filter((job) => job.status === "processing").length,
    completed: jobs.filter((job) => job.status === "completed").length,
    failed: jobs.filter((job) => job.status === "failed").length,
  };

  const filteredJobs =
    filter === "all" ? jobs : jobs.filter((job) => job.status === filter);

  const summaryCards = [
    { label: "Total Jobs", value: counts.all, icon: Activity },
    { label: "Queued", value: counts.queued, icon: Clock3 },
    { label: "Processing", value: counts.processing, icon: RefreshCw },
    { label: "Completed", value: counts.completed, icon: CheckCircle2 },
    { label: "Failed", value: counts.failed, icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Processing Queue
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor document processing jobs for {clientName}.
          </p>
        </div>

        <Button
          variant="secondary"
          disabled={refreshing || loading}
          onClick={() => void loadJobs(true)}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {summaryCards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-card border border-border bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{label}</span>
              <Icon className="h-4 w-4 text-accent" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-foreground">
              {value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "queued", "processing", "completed", "failed"] as const).map(
          (item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === item
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle"
              }`}
            >
              {item === "all" ? "All jobs" : item}
            </button>
          ),
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-control border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-semibold text-foreground">Processing Jobs</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Showing the latest 100 jobs for this client workspace.
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            Loading processing jobs...
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <FileText className="h-9 w-9 text-muted-foreground" />
            <p className="mt-3 font-medium text-foreground">No jobs found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {filter === "all"
                ? "Upload a document to create a processing job."
                : `There are no ${filter} jobs right now.`}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredJobs.map((job) => (
              <div key={job.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                      <FileText className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <p className="break-all text-sm font-semibold text-foreground">
                        {job.document_name || "Document unavailable"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {job.job_type.replace(/_/g, " ")}
                      </p>
                    </div>
                  </div>

                  <StatusBadge status={job.status} />
                </div>

                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-muted-foreground">Attempts</p>
                    <p className="mt-1 font-semibold text-foreground">
                      {job.attempts} / {job.max_attempts}
                    </p>
                  </div>

                  <div>
                    <p className="text-muted-foreground">Created</p>
                    <p className="mt-1 font-medium text-foreground">
                      {formatDate(job.created_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-muted-foreground">Completed</p>
                    <p className="mt-1 font-medium text-foreground">
                      {formatDate(job.completed_at || "")}
                    </p>
                  </div>
                </div>

                {job.last_error && (
                  <div className="rounded-control border border-red-200 bg-red-50 p-3">
                    <p className="text-xs font-semibold text-red-800">
                      Last processing error
                    </p>
                    <p className="mt-1 break-words text-xs text-red-700">
                      {job.last_error}
                    </p>
                  </div>
                )}

                <p className="break-all text-[10px] text-muted-foreground">
                  Job ID: {job.id}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
