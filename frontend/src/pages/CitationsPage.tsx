
import * as React from "react";
import {
  ExternalLink,
  FileText,
  Quote,
  Search,
  BookOpen,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCitationHistory } from "@/lib/citationHistory";

interface CitationsPageProps {
  clientId: string;
  clientName: string;
}

export default function CitationsPage({
  clientId,
  clientName,
}: CitationsPageProps) {
  const [search, setSearch] = React.useState("");
  const [refreshKey, setRefreshKey] = React.useState(0);

  const citations = React.useMemo(
    () => getCitationHistory(clientId),
    [clientId, refreshKey],
  );

  const filteredCitations = citations.filter((entry) => {
    const term = search.toLowerCase();

    return (
      entry.citation.document_name.toLowerCase().includes(term) ||
      entry.citation.excerpt.toLowerCase().includes(term) ||
      entry.question.toLowerCase().includes(term)
    );
  });

  const openCitation = (documentId: string, page: number) => {
    if (!clientId || !documentId) return;

    const url =
      `/api/clients/${encodeURIComponent(clientId)}` +
      `/documents/${encodeURIComponent(documentId)}/file` +
      `#page=${Math.max(1, Number(page) || 1)}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Quote className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                Citations
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Source references from AI Assistant for {clientName}.
              </p>
            </div>
          </div>
        </div>

        <Badge variant="accent">
          {citations.length} source{citations.length === 1 ? "" : "s"}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search documents, questions or excerpts..."
            className="w-full rounded-control border border-border bg-surface py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent"
          />
        </div>

        <Button
          variant="secondary"
          onClick={() => setRefreshKey((value) => value + 1)}
        >
          Refresh
        </Button>
      </div>

      {filteredCitations.length === 0 ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <BookOpen className="h-7 w-7" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-foreground">
            {citations.length === 0
              ? "No citations yet"
              : "No matching citations"}
          </h2>

          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {citations.length === 0
              ? "Ask the AI Assistant a question about your documents. Verified source references will appear here."
              : "Try another search term to find a source reference."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCitations.map((entry) => (
            <article
              key={entry.id}
              className="rounded-card border border-border bg-surface p-4 shadow-subtle"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                    <FileText className="h-4 w-4" />
                  </div>

                  <div className="min-w-0">
                    <h3 className="break-all text-sm font-semibold text-foreground">
                      {entry.citation.document_name}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Question: {entry.question}
                    </p>
                  </div>
                </div>

                <Badge variant="neutral">
                  Page {entry.citation.page}
                </Badge>
              </div>

              <div className="mt-4 rounded-control bg-surface-subtle p-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Source excerpt
                </p>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                  {entry.citation.excerpt}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Saved {new Date(entry.createdAt).toLocaleString()}
                </span>

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    openCitation(
                      entry.citation.document_id,
                      entry.citation.page,
                    )
                  }
                >
                  <ExternalLink className="mr-2 h-3.5 w-3.5" />
                  Open original PDF
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
