
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock,
  FileCheck2,
  FileText,
  FolderOpen,
  Layers,
  MessageSquareText,
  RefreshCw,
  Upload,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { PreviewClientWorkspace } from "@/data/previewDashboard";
import type { ClientWorkspace } from "@/lib/clients";
import {
  listDocuments,
  getDocument,
  type UploadedDocument,
} from "@/lib/documents";
import { listJobs, type ProcessingJob } from "@/lib/jobs";

interface DashboardPageProps {
  activeClient: PreviewClientWorkspace;
  clients: ClientWorkspace[];
  onSelectClient: (clientId: string) => void;
  onOpenClientSwitcher: () => void;
  onOpenUploadModal: () => void;
  onOpenAssistant: () => void;
  onOpenMilestoneNote: (
    title: string,
    milestone: string,
    detail: string
  ) => void;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export function DashboardPage({
  activeClient,
  clients,
  onOpenClientSwitcher,
  onOpenUploadModal,
  onOpenAssistant,
}: DashboardPageProps) {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!activeClient.id) {
      setDocuments([]);
      setJobs([]);
      setReviewCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [documentData, jobData] = await Promise.all([
        listDocuments(activeClient.id),
        listJobs(activeClient.id),
      ]);

      setDocuments(documentData);
      setJobs(jobData);

      const details = await Promise.all(
        documentData.map(async (document) => {
          try {
            return await getDocument(activeClient.id, document.id);
          } catch {
            return null;
          }
        })
      );

      const flaggedCount = details.reduce((total, detail) => {
        if (!detail?.extracted_data?.structured_data) return total;

        const structured = detail.extracted_data.structured_data;

        
        const fields = Object.values(structured.fields ?? {});
        const flaggedFields = fields.filter(
          (field) => field != null && field.review_required === true
        ).length;

        const lineItems = Array.isArray(structured.line_items)
          ? structured.line_items
          : [];

        const flaggedItems = lineItems.filter(
          (item) => item != null && item.review_required === true
        ).length;

        return total + flaggedFields + flaggedItems;
      }, 0);

      setReviewCount(flaggedCount);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, [activeClient.id]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const readyCount = documents.filter(
    (document) => document.status === "ready"
  ).length;

  const processingCount = jobs.filter(
    (job) => job.status === "queued" || job.status === "processing"
  ).length;

  const metrics = [
    {
      label: "Ready Documents",
      value: readyCount,
      meta: "Searchable documents",
      icon: FileCheck2,
      tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Processing Queue",
      value: processingCount,
      meta: "Queued or processing jobs",
      icon: Clock,
      tone: "text-indigo-700 bg-indigo-50 border-indigo-200",
    },
    {
      label: "Review Flags",
      value: reviewCount,
      meta: "Fields and line items requiring review",
      icon: AlertTriangle,
      tone: "text-amber-700 bg-amber-50 border-amber-200",
    },
    {
      label: "Client Workspaces",
      value: clients.length,
      meta: "Workspaces you can access",
      icon: Layers,
      tone: "text-foreground bg-surface-subtle border-border",
    },
  ];

  const recentDocuments = [...documents]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2">
            <Badge variant="accent">Active Workspace</Badge>
          </div>

          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">
            Workspace Overview
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            {activeClient.name} · GSTIN{" "}
            <span className="font-mono text-foreground">
              {activeClient.gstin || "Not provided"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => void loadDashboard()}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>

          <Button variant="secondary" onClick={onOpenClientSwitcher}>
            Switch Client
          </Button>

          <Button variant="secondary" onClick={onOpenAssistant}>
            <MessageSquareText className="h-4 w-4 text-accent" />
            Ask Assistant
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <Card key={metric.label} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {metric.label}
                </span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-control border ${metric.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>

              <div className="mt-3 font-mono text-2xl font-semibold tabular-nums">
                {loading ? "—" : metric.value}
              </div>

              <p className="mt-1 text-xs text-muted-foreground">
                {metric.meta}
              </p>
            </Card>
          );
        })}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader>
            <CardTitle>Document Pipeline</CardTitle>
            <CardDescription>
              Actual documents uploaded to this client workspace.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Loading documents...
              </p>
            ) : recentDocuments.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <FolderOpen className="h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">
                  No documents uploaded yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Upload invoices, credit notes, GST registers or agreements.
                </p>
                <Button className="mt-4" onClick={onOpenUploadModal}>
                  <Upload className="h-4 w-4" />
                  Upload Documents
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {recentDocuments.map((document) => (
                  <div
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FileText className="h-5 w-5 shrink-0 text-accent" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {document.original_filename}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(document.created_at)}
                          {document.page_count
                            ? ` · ${document.page_count} pages`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <Badge variant={document.status === "ready" ? "accent" : "neutral"}>
                      {document.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}

                <p className="pt-2 text-xs text-muted-foreground">
                  Showing {recentDocuments.length} of {documents.length} documents.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Accountant Review</CardTitle>
              <CardDescription>
                Extraction fields and line items requiring verification.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {loading ? (
                <p className="py-5 text-center text-sm text-muted-foreground">
                  Loading review items...
                </p>
              ) : reviewCount > 0 ? (
                <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <AlertTriangle className="h-6 w-6 text-amber-700" />
                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      {reviewCount} review flag(s)
                    </p>
                    <p className="text-xs text-amber-800">
                      Check extracted fields and line items.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center py-5 text-center">
                  <AlertTriangle className="h-7 w-7 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">No review items</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    No extracted fields are currently marked for review.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Client Workspaces</CardTitle>
              <CardDescription>
                Workspaces available to your account.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-2">
              {clients.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No accessible workspaces.
                </p>
              ) : (
                clients.map((client) => {
                  const selected = client.id === activeClient.id;

                  return (
                    <button
                      key={client.id}
                      type="button"
                      disabled={selected}
                      onClick={onOpenClientSwitcher}
                      className={`flex w-full items-center justify-between rounded-control border px-3 py-3 text-left transition-colors ${
                        selected
                          ? "border-accent bg-accent-soft/60"
                          : "border-border bg-surface hover:bg-surface-subtle"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {client.name}
                        </p>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {client.gstin || "GSTIN not provided"}
                        </p>
                      </div>

                      {selected && <Badge variant="accent">Active</Badge>}
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}

export default DashboardPage;
