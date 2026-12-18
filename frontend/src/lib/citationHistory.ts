
import type { AssistantCitation } from "@/lib/assistant";

export interface CitationHistoryEntry {
  id: string;
  question: string;
  citation: AssistantCitation;
  createdAt: string;
}

const getStorageKey = (clientId: string) =>
  `practice-desk:citation-history:${clientId}`;

export function saveCitationHistory(
  clientId: string,
  question: string,
  citations: AssistantCitation[],
) {
  if (!clientId || !citations.length) return;

  try {
    const existing = getCitationHistory(clientId);

    const newEntries: CitationHistoryEntry[] = citations.map(
      (citation, index) => ({
        id: `${Date.now()}-${index}-${citation.document_id}`,
        question,
        citation,
        createdAt: new Date().toISOString(),
      }),
    );

    sessionStorage.setItem(
      getStorageKey(clientId),
      JSON.stringify([...newEntries, ...existing].slice(0, 200)),
    );
  } catch {
    // Storage may be unavailable; assistant citations still work.
  }
}

export function getCitationHistory(
  clientId: string,
): CitationHistoryEntry[] {
  if (!clientId) return [];

  try {
    const stored = sessionStorage.getItem(getStorageKey(clientId));
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
