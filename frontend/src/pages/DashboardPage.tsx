import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  FileWarning,
  FolderOpen,
  Layers,
  MessageSquareText,
  Search,
  Sparkles,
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
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PREVIEW_CLIENTS,
  PREVIEW_DOCUMENTS,
  PREVIEW_REVIEW_ITEMS,
  type PreviewClientWorkspace,
  type PreviewDocumentRow,
  type PreviewDocumentStatus,
} from "@/data/previewDashboard";
import type { PreviewViewState } from "@/components/layout/TopNav";
import { cn } from "@/lib/utils";

interface DashboardPageProps {
  activeClient: PreviewClientWorkspace;
  viewState: PreviewViewState;
  onSelectClient: (client: PreviewClientWorkspace) => void;
  onOpenClientSwitcher: () => void;
  onOpenUploadModal: () => void;
  onSelectDocument: (doc: PreviewDocumentRow) => void;
  onOpenMilestoneNote: (title: string, milestone: string, detail: string) => void;
}

const STATUS_FILTERS: Array<"All" | PreviewDocumentStatus> = [
  "All",
  "Ready",
  "Processing",
  "Queued",
  "Failed",
];

function renderStatusBadge(status: PreviewDocumentStatus) {
  switch (status) {
    case "Ready":
      return (
        <Badge variant="ready">
          <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
          Ready
        </Badge>
      );
    case "Processing":
      return (
        <Badge variant="processing">
          <span className="h-1.5 w-1.5 rounded-full bg-[#4F46E5]" />
          Processing
        </Badge>
      );
    case "Queued":
      return (
        <Badge variant="neutral">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6B7280]" />
          Queued
        </Badge>
      );
    case "Failed":
      return (
        <Badge variant="failed">
          <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
          Failed
        </Badge>
      );
  }
}

export function DashboardPage({
  activeClient,
  viewState,
  onSelectClient,
  onOpenClientSwitcher,
  onOpenUploadModal,
  onSelectDocument,
  onOpenMilestoneNote,
}: DashboardPageProps) {
  const [statusFilter, setStatusFilter] = React.useState<"All" | PreviewDocumentStatus>("All");
  const [searchQuery, setSearchQuery] = React.useState("");

  const clientDocuments = React.useMemo(() => {
    return PREVIEW_DOCUMENTS.filter((doc) => {
      const matchesFilter = statusFilter === "All" || doc.status === statusFilter;
      const matchesSearch =
        searchQuery.trim() === "" ||
        doc.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.docType.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.stageNote.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [statusFilter, searchQuery]);

  const metrics = [
    {
      label: "Ready Documents",
      value: String(activeClient.readyCount),
      meta: "Searchable in active workspace",
      icon: FileCheck2,
      tone: "text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]",
    },
    {
      label: "Processing Queue",
      value: String(activeClient.processingCount),
      meta: "Async worker · max 3 attempts",
      icon: Clock,
      tone: "text-accent bg-accent-soft border-indigo-200",
    },
    {
      label: "Review Flags",
      value: String(activeClient.flaggedCount),
      meta: "Mismatches or illegible regions",
      icon: AlertTriangle,
      tone: "text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]",
    },
    {
      label: "Client Workspaces",
      value: String(PREVIEW_CLIENTS.length),
      meta: "Isolated tenant boundaries",
      icon: Layers,
      tone: "text-foreground bg-surface-subtle border-border",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Transparent Design-Preview Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-2.5 shadow-subtle">
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <Badge variant="accent">Design Preview</Badge>
          <span>
            Milestone 2 shell &amp; dashboard layout using temporary sample data. Live API
            connectivity is verified via <code className="font-mono text-foreground">/api/health</code>.
          </span>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          Client ID: {activeClient.id}
        </span>
      </div>

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-foreground">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeClient.name} ·{" "}
            <span className="font-mono text-xs text-foreground">
              GSTIN {activeClient.gstin}
            </span>{" "}
            · Updated {activeClient.lastActivity}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="md" onClick={onOpenClientSwitcher}>
            Switch Client
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() =>
              onOpenMilestoneNote(
                "AI Document Assistant",
                "Milestone 7 & 8",
                "Grounded hybrid search (BM25 + pgvector), clause reranking, exact page citations, and honest no-answer responses will be wired here.",
              )
            }
          >
            <MessageSquareText className="h-4 w-4 text-accent" />
            <span>Ask Assistant</span>
          </Button>
        </div>
      </div>

      {/* Loading State */}
      {viewState === "loading" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Card key={index} className="p-5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-3 h-7 w-14" />
                <Skeleton className="mt-2 h-3 w-36" />
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2 p-5 space-y-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </Card>
            <Card className="p-5 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </Card>
          </div>
        </div>
      )}

      {/* Empty State */}
      {viewState === "empty" && (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No documents in this client workspace yet"
          description={`Upload tax invoices, credit notes, GST registers, or agreements for ${activeClient.name}. Supports PDF, PNG, and JPEG up to 50 PDFs per workspace.`}
          action={
            <Button variant="primary" size="md" onClick={onOpenUploadModal}>
              <Upload className="h-4 w-4" />
              <span>Upload First Batch</span>
            </Button>
          }
        />
      )}

      {/* Populated Preview State */}
      {viewState === "populated" && (
        <>
          {/* KPI Strip */}
          <section
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            aria-label="Workspace summary metrics"
          >
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <Card key={metric.label} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-medium text-muted-foreground">
                      {metric.label}
                    </span>
                    <span
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-control border",
                        metric.tone,
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {metric.value}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{metric.meta}</p>
                </Card>
              );
            })}
          </section>

          {/* Main Content Grid */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* Document Activity Table */}
            <Card className="xl:col-span-2 overflow-hidden">
              <CardHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Document Pipeline &amp; Index Status</CardTitle>
                  <CardDescription className="mt-0.5">
                    Sample firm-wide queue preview. Ready documents remain searchable during new
                    uploads.
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter files..."
                    className="pl-8 h-9 text-xs"
                    aria-label="Filter documents"
                  />
                </div>
              </CardHeader>

              {/* Status Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-surface-subtle/60 px-5 py-2.5">
                {STATUS_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setStatusFilter(filter)}
                    className={cn(
                      "rounded-control px-2.5 py-1 text-xs font-medium transition-colors",
                      statusFilter === filter
                        ? "bg-foreground text-white"
                        : "text-muted-foreground hover:bg-surface hover:text-foreground",
                    )}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              {clientDocuments.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<FileText className="h-5 w-5" />}
                    title="No matching documents"
                    description="No preview documents match the current status or search filter."
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setStatusFilter("All");
                          setSearchQuery("");
                        }}
                      >
                        Reset filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-surface-subtle">
                      <TableHead>Document</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Pages</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Updated</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientDocuments.map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell>
                          <div className="flex items-start gap-2.5">
                            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 max-w-[205px]">
                              <div className="truncate font-medium text-foreground">
                                {doc.filename}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                {doc.stageNote}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {doc.docType}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums text-foreground">
                          {doc.pages > 0 ? doc.pages : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {renderStatusBadge(doc.status)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {doc.updatedAt}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onSelectDocument(doc)}
                          >
                            Inspect
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>

            {/* Right Rail: Review Flags + Client Workspaces */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Needs Accountant Review</CardTitle>
                    <CardDescription className="mt-0.5">
                      Discrepancies and extraction warnings preserved without silent edits.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {PREVIEW_REVIEW_ITEMS.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-control border border-border bg-surface-subtle/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-xs font-semibold text-foreground">
                          {item.severity === "failed" ? (
                            <FileWarning className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                          )}
                          <span className="truncate">{item.documentName}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {item.pageRef}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                        {item.summary}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">{item.clientName}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenMilestoneNote(
                              "Split-Screen Document Inspection",
                              "Milestone 6 & 8",
                              `Source-linked viewer with bounding boxes, reconciliation checks, and extracted line items for ${item.documentName} will be connected in Milestones 6 & 8.`,
                            )
                          }
                          className="inline-flex items-center gap-1 font-medium text-accent hover:text-accent-hover"
                        >
                          <span>Review source</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Assigned Client Workspaces</CardTitle>
                    <CardDescription className="mt-0.5">
                      Switching workspaces isolates chat history, search, and uploads.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {PREVIEW_CLIENTS.map((client) => {
                    const isSelected = client.id === activeClient.id;
                    return (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => onSelectClient(client)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-control border px-3 py-2.5 text-left transition-colors",
                          isSelected
                            ? "border-accent bg-accent-soft/60"
                            : "border-border bg-surface hover:bg-surface-subtle",
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-semibold text-foreground">
                              {client.name}
                            </span>
                            {isSelected && (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {client.gstin}
                          </div>
                        </div>
                        <div className="ml-3 text-right">
                          <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                            {client.readyCount}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">ready</span>
                        </div>
                      </button>
                    );
                  })}

                  <div className="pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        onOpenMilestoneNote(
                          "Grounded Workspace Q&A",
                          "Milestone 7",
                          "Ask across all Ready documents in the selected client workspace with clause-level retrieval and verifiable page citations.",
                        )
                      }
                    >
                      <Sparkles className="h-3.5 w-3.5 text-accent" />
                      <span>Query Ready Documents</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
