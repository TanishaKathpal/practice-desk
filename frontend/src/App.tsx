import * as React from "react";
import { CheckCircle2, FileUp, Info } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import type { NavSectionId } from "@/components/layout/Sidebar";
import type { PreviewViewState } from "@/components/layout/TopNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  PREVIEW_CLIENTS,
  type PreviewClientWorkspace,
  type PreviewDocumentRow,
} from "@/data/previewDashboard";
import { fetchBackendHealth, type HealthStatusResponse } from "@/lib/health";
import { DashboardPage } from "@/pages/DashboardPage";

interface MilestoneModalState {
  open: boolean;
  title: string;
  milestone: string;
  detail: string;
}

export function App() {
  const [activeSection, setActiveSection] = React.useState<NavSectionId>("dashboard");
  const [activeClient, setActiveClient] = React.useState<PreviewClientWorkspace>(PREVIEW_CLIENTS[0]);
  const [viewState, setViewState] = React.useState<PreviewViewState>("populated");

  const [clientModalOpen, setClientModalOpen] = React.useState(false);
  const [uploadModalOpen, setUploadModalOpen] = React.useState(false);
  const [selectedDoc, setSelectedDoc] = React.useState<PreviewDocumentRow | null>(null);
  const [milestoneModal, setMilestoneModal] = React.useState<MilestoneModalState>({
    open: false,
    title: "",
    milestone: "",
    detail: "",
  });

  const [health, setHealth] = React.useState<{
    loading: boolean;
    ok: boolean;
    data?: HealthStatusResponse;
    error?: string;
  }>({ loading: true, ok: false });

  React.useEffect(() => {
    let cancelled = false;
    fetchBackendHealth().then((result) => {
      if (!cancelled) {
        setHealth({
          loading: false,
          ok: result.ok,
          data: result.data,
          error: result.error,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectSection = (item: {
    id: NavSectionId;
    label: string;
    milestoneTag?: string;
  }) => {
    if (item.id === "dashboard") {
      setActiveSection("dashboard");
      return;
    }
    setMilestoneModal({
      open: true,
      title: item.label,
      milestone: item.milestoneTag ? `Scheduled for ${item.milestoneTag}` : "Upcoming Milestone",
      detail: `Only the Milestone 1 foundation and Milestone 2 Dashboard shell are active right now. The "${item.label}" screen and its real backend endpoints will be implemented after Milestone 2 review approval.`,
    });
  };

  return (
    <>
      <AppShell
        activeSection={activeSection}
        activeClient={activeClient}
        health={health}
        viewState={viewState}
        onChangeViewState={setViewState}
        onSelectSection={handleSelectSection}
        onOpenClientSwitcher={() => setClientModalOpen(true)}
        onOpenUploadModal={() => setUploadModalOpen(true)}
      >
        <DashboardPage
          activeClient={activeClient}
          viewState={viewState}
          onSelectClient={(client) => setActiveClient(client)}
          onOpenClientSwitcher={() => setClientModalOpen(true)}
          onOpenUploadModal={() => setUploadModalOpen(true)}
          onSelectDocument={(doc) => setSelectedDoc(doc)}
          onOpenMilestoneNote={(title, milestone, detail) =>
            setMilestoneModal({ open: true, title, milestone, detail })
          }
        />
      </AppShell>

      {/* Client Switcher Modal */}
      <Modal
        open={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        title="Switch Client Workspace"
        description="Preview of tenant-scoped client workspace switching. Selecting a workspace updates the active context."
        footer={
          <Button variant="secondary" onClick={() => setClientModalOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="space-y-2.5">
          {PREVIEW_CLIENTS.map((client) => {
            const selected = client.id === activeClient.id;
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => {
                  setActiveClient(client);
                  setClientModalOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-control border border-border bg-surface px-3.5 py-3 text-left transition-colors hover:border-border-strong hover:bg-surface-subtle"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <span>{client.name}</span>
                    {selected && <CheckCircle2 className="h-4 w-4 text-accent" />}
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                    GSTIN {client.gstin}
                  </div>
                </div>
                <Badge variant={selected ? "accent" : "neutral"}>
                  {client.readyCount} ready
                </Badge>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Upload Batch Preview Modal */}
      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Batch Upload Preview"
        description={`Target workspace: ${activeClient.name}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setUploadModalOpen(false)}>
              Close
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-surface-subtle px-6 py-8 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-accent">
              <FileUp className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              Real multi-file upload &amp; SHA-256 deduplication arrive in Milestone 4
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Accepted formats: PDF (up to 50 per workspace), PNG, and JPEG. Uploads will store
              to private object storage and return a stable document ID immediately.
            </p>
          </div>
        </div>
      </Modal>

      {/* Document Row Preview Modal */}
      <Modal
        open={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        title={selectedDoc?.filename ?? "Document Preview"}
        description={
          selectedDoc ? `${selectedDoc.docType} · ${selectedDoc.updatedAt}` : undefined
        }
        footer={
          <Button variant="secondary" onClick={() => setSelectedDoc(null)}>
            Close
          </Button>
        }
      >
        {selectedDoc && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-control border border-border bg-surface-subtle px-3 py-2">
              <span className="text-xs text-muted-foreground">Pipeline Status</span>
              <span className="font-medium text-foreground">{selectedDoc.status}</span>
            </div>
            <div className="flex items-center justify-between rounded-control border border-border bg-surface-subtle px-3 py-2">
              <span className="text-xs text-muted-foreground">Page Count</span>
              <span className="font-mono text-xs text-foreground">
                {selectedDoc.pages > 0 ? selectedDoc.pages : "Unreadable"}
              </span>
            </div>
            <div className="rounded-control border border-border bg-surface-subtle px-3 py-2.5">
              <span className="block text-xs text-muted-foreground">Processing Note</span>
              <span className="mt-1 block text-xs font-medium text-foreground">
                {selectedDoc.stageNote}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Split-screen PDF/image inspection, line items, and source bounding boxes will be
              wired in Milestones 6 and 8.
            </p>
          </div>
        )}
      </Modal>

      {/* Milestone Info Modal */}
      <Modal
        open={milestoneModal.open}
        onClose={() => setMilestoneModal((prev) => ({ ...prev, open: false }))}
        title={milestoneModal.title}
        description={milestoneModal.milestone}
        footer={
          <Button
            variant="primary"
            onClick={() => setMilestoneModal((prev) => ({ ...prev, open: false }))}
          >
            Got it
          </Button>
        }
      >
        <div className="flex items-start gap-3 rounded-control border border-border bg-surface-subtle p-3.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p className="text-xs leading-5 text-foreground">{milestoneModal.detail}</p>
        </div>
      </Modal>
    </>
  );
}

export default App;
