
import * as React from "react";
import ReactMarkdown from "react-markdown";
import {
  Bot,
  FileText,
  MessageSquare,
  Send,
  Sparkles,
  User,
  ExternalLink,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { askAssistant, type AssistantCitation } from "@/lib/assistant";
import { saveCitationHistory } from "@/lib/citationHistory";

interface AssistantPageProps {
  clientId: string;
  clientName: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: AssistantCitation[];
}

const SUGGESTED_QUESTIONS = [
  "What is the grand total of invoice NS-2048?",
  "Who is the vendor in the uploaded invoice?",
  "What are the line items and their amounts?",
  "What is the GST amount?",
];

export default function AssistantPage({
  clientId,
  clientName,
}: AssistantPageProps) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [question, setQuestion] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const openCitation = (citation: AssistantCitation) => {
    if (!clientId || !citation.document_id) return;

    const page = Math.max(1, Number(citation.page) || 1);

    const url =
      `/api/clients/${encodeURIComponent(clientId)}` +
      `/documents/${encodeURIComponent(citation.document_id)}/file` +
      `#page=${page}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleAsk = async (value?: string) => {
    const prompt = (value ?? question).trim();

    if (!prompt || loading || !clientId) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: prompt,
    };

    setMessages((previous) => [...previous, userMessage]);
    setQuestion("");
    setError("");
    setLoading(true);

    try {
      const result = await askAssistant(clientId, prompt);
      saveCitationHistory(clientId, prompt, result.citations);

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.answer,
          citations: result.citations,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleAsk();
  };

  return (
    <div className="flex h-[calc(100vh-64px)] min-h-[600px] flex-col bg-background">
      <div className="flex items-center justify-between border-b border-border bg-surface px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              AI Assistant
            </h1>
            <p className="text-xs text-muted-foreground">
              Ask questions about your accounting documents
            </p>
          </div>
        </div>

        <Badge variant="accent">Groq AI</Badge>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-4xl">
          {messages.length === 0 ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Bot className="h-8 w-8" />
              </div>

              <h2 className="mt-5 text-xl font-semibold text-foreground">
                Your document intelligence assistant
              </h2>

              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Ask questions about invoices, vendors, taxes, totals and
                other information extracted from documents in{" "}
                <span className="font-medium text-foreground">
                  {clientName}
                </span>.
              </p>

              <div className="mt-8 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleAsk(item)}
                    className="rounded-xl border border-border bg-surface p-4 text-left text-sm text-foreground transition hover:border-accent hover:bg-accent-soft disabled:opacity-50"
                  >
                    <MessageSquare className="mb-3 h-4 w-4 text-accent" />
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-7">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === "user" ? "flex-row-reverse" : ""
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      message.role === "assistant"
                        ? "bg-accent-soft text-accent"
                        : "bg-surface-subtle text-muted-foreground"
                    }`}
                  >
                    {message.role === "assistant" ? (
                      <Bot className="h-5 w-5" />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </div>

                  <div
                    className={`max-w-[85%] min-w-0 ${
                      message.role === "user" ? "text-right" : ""
                    }`}
                  >
                    <div
                      className={`inline-block rounded-2xl px-4 py-3 text-left text-sm leading-6 ${
                        message.role === "user"
                          ? "bg-accent text-white"
                          : "border border-border bg-surface text-foreground"
                      }`}
                    >
                      {message.role === "assistant" ? (
                        <div className="break-words [&_strong]:font-bold [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5">
                          <ReactMarkdown>{message.content}</ReactMarkdown>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">
                          {message.content}
                        </p>
                      )}
                    </div>

                    {message.citations && message.citations.length > 0 && (
                      <div className="mt-3 text-left">
                        <p className="mb-2 text-xs font-semibold text-muted-foreground">
                          SOURCES ({message.citations.length})
                        </p>

                        <div className="space-y-2">
                          {message.citations.map((citation) => (
                            <button
                              key={`${message.id}-${citation.source}`}
                              type="button"
                              onClick={() => openCitation(citation)}
                              className="group block w-full rounded-xl border border-border bg-surface p-3 text-left transition hover:border-accent hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              title={`Open ${citation.document_name}, page ${citation.page}`}
                            >
                              <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 shrink-0 text-accent" />

                                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
                                  {citation.document_name}
                                </span>

                                <Badge variant="neutral">
                                  Page {citation.page}
                                </Badge>

                                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition group-hover:text-accent" />
                              </div>

                              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                                {citation.excerpt}
                              </p>

                              <p className="mt-2 text-[11px] font-medium text-accent">
                                Click to view original source
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">
                    Thinking and searching your documents...
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border bg-surface px-4 py-4 sm:px-8">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-4xl items-end gap-3 rounded-2xl border border-border bg-background p-2 shadow-sm focus-within:border-accent"
        >
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void handleAsk();
              }
            }}
            placeholder="Ask something about your documents..."
            rows={1}
            disabled={loading || !clientId}
            className="max-h-32 min-h-10 flex-1 resize-y bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50"
          />

          <Button
            type="submit"
            disabled={!question.trim() || loading || !clientId}
            className="h-10 w-10 shrink-0 px-0"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>

        <p className="mx-auto mt-2 max-w-4xl text-center text-[11px] text-muted-foreground">
          AI responses are based on retrieved document evidence. Always verify
          important accounting information against the original source.
        </p>
      </div>
    </div>
  );
}
