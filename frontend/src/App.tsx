
import * as React from "react";
import { CheckCircle2, FileUp, Info } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import type { NavSectionId } from "@/components/layout/Sidebar";
import type { PreviewViewState } from "@/components/layout/TopNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { AuthPage } from "@/pages/AuthPage";
import {
  getCurrentUser,
  switchClient,
  type AuthResponse,
} from "@/lib/auth";
import type { PreviewClientWorkspace } from "@/data/previewDashboard";
import {
  fetchBackendHealth,
  type HealthStatusResponse,
} from "@/lib/health";
import {
  uploadDocument,
  type UploadedDocument,
} from "@/lib/documents";
import type { ClientWorkspace } from "@/lib/clients";
import { ClientsPage } from "@/pages/ClientsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import DocumentsPage from "@/pages/DocumentsPage";
import ExtractionReviewPage from "@/pages/ExtractionReviewPage";
import AssistantPage from "@/pages/AssistantPage";
import CitationsPage from "@/pages/CitationsPage";
import SettingsPage from "@/pages/SettingsPage";
import ProcessingQueuePage from "@/pages/ProcessingQueuePage";
import TeamAccessPage from "@/pages/TeamAccessPage";
interface MilestoneModalState {
  open: boolean;
  title: string;
  milestone: string;
  detail: string;
}

export function App() {
  const [activeSection, setActiveSection] =
    React.useState<NavSectionId>("dashboard");

  const [viewState, setViewState] =
    React.useState<PreviewViewState>("populated");

  const [clientModalOpen, setClientModalOpen] = React.useState(false);
  const [uploadModalOpen, setUploadModalOpen] = React.useState(false);

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadedDocument, setUploadedDocument] =
    React.useState<UploadedDocument | null>(null);
  const [uploadError, setUploadError] = React.useState("");

  const [selectedDocumentId, setSelectedDocumentId] =
    React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [milestoneModal, setMilestoneModal] =
    React.useState<MilestoneModalState>({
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

  const [auth, setAuth] = React.useState<AuthResponse | null>(null);
  const [authChecking, setAuthChecking] = React.useState(true);
  const [switchingClient, setSwitchingClient] = React.useState(false);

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

  React.useEffect(() => {
    let cancelled = false;

    getCurrentUser()
      .then((data) => {
        if (!cancelled) setAuth(data);
      })
      .catch(() => {
        if (!cancelled) setAuth(null);
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activeClient = React.useMemo<PreviewClientWorkspace>(() => {
    const client = auth?.active_client;

    if (!client) {
      return {
        id: "",
        name: "No client selected",
        gstin: "",
        readyCount: 0,
        processingCount: 0,
        flaggedCount: 0,
        lastActivity: "—",
      };
    }

    return {
      id: client.id,
      name: client.name,
      gstin: client.gstin ?? "—",
      readyCount: 0,
      processingCount: 0,
      flaggedCount: 0,
      lastActivity: "—",
    };
  }, [auth]);

  const handleSwitchClient = async (clientId: string) => {
    if (switchingClient) return;

    try {
      setSwitchingClient(true);

      const updatedAuth = await switchClient(clientId);

      setAuth(updatedAuth);
      setClientModalOpen(false);
      setSelectedDocumentId(null);
      setActiveSection("dashboard");
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Unable to switch client workspace."
      );
    } finally {
      setSwitchingClient(false);
    }
  };

  const handleClientCreated = async (client: ClientWorkspace) => {
    await handleSwitchClient(client.id);
  };

  const handleUpload = async () => {
    if (!selectedFile || !auth?.active_client?.id || uploading) return;

    setUploading(true);
    setUploadError("");
    setUploadedDocument(null);

    try {
      const result = await uploadDocument(
        auth.active_client.id,
        selectedFile
      );

      setUploadedDocument(result);
      setSelectedFile(null);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "Upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleCloseUpload = () => {
    if (uploading) return;

    setUploadModalOpen(false);
    setSelectedFile(null);
    setUploadedDocument(null);
    setUploadError("");
  };

  const handleSelectSection = (item: {
    id: NavSectionId;
    label: string;
    milestoneTag?: string;
  }) => {
    if (
      item.id === "dashboard" ||
      item.id === "clients" ||
      item.id === "documents" ||
      item.id === "assistant" ||
      item.id === "citations" ||
      item.id === "settings" ||
       item.id === "queue" ||
       item.id === "team"  ||
       item.id === "extraction"
    ) {
      setActiveSection(item.id);
      return;
    }

    setMilestoneModal({
      open: true,
      title: item.label,
      milestone: item.milestoneTag
        ? `Scheduled for ${item.milestoneTag}`
        : "Upcoming Milestone",
      detail: `The "${item.label}" screen is scheduled for a later milestone.`,
    });
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">
          Checking your session...
        </p>
      </div>
    );
  }

  if (!auth) {
    return <AuthPage onAuthenticated={setAuth} />;
  }

  return (
    <>
      <AppShell
        activeSection={activeSection}

        activeClient={activeClient}
        firmName={auth.active_firm?.firm_name ?? "Your Firm"}
        userName={auth.user.full_name}
        userRole={auth.active_firm?.role ?? "Member"}
        health={health}
        viewState={viewState}
        onChangeViewState={setViewState}
        onSelectSection={handleSelectSection}
        onOpenClientSwitcher={() => setClientModalOpen(true)}
        onOpenUploadModal={() => setUploadModalOpen(true)}
      >
        {activeSection === "extraction" &&
        selectedDocumentId &&
        auth.active_client ? (
          <ExtractionReviewPage
            clientId={auth.active_client.id}
            documentId={selectedDocumentId}
            onBack={() => {
              setSelectedDocumentId(null);
              setActiveSection("documents");
            }}
          />
          ) : activeSection === "extraction" && auth.active_client ? (
          <DocumentsPage
            clientId={auth.active_client.id}
            onOpenDocument={(document) => {
              setSelectedDocumentId(document.id);
            }}
          />
          ) : activeSection === "queue" && auth.active_client ? (
  <ProcessingQueuePage
    clientId={auth.active_client.id}
    clientName={auth.active_client.name}
  />
        ) : activeSection === "documents" && auth.active_client ? (
          <DocumentsPage
            clientId={auth.active_client.id}
            onOpenDocument={(document) => {
              setSelectedDocumentId(document.id);
              setActiveSection("extraction");
            }}
          />
          ) : activeSection === "assistant" && auth.active_client ? (
  <AssistantPage
    clientId={auth.active_client.id}
    clientName={auth.active_client.name}
  />

  ) : activeSection === "citations" && auth.active_client ? (
  <CitationsPage
    clientId={auth.active_client.id}
    clientName={auth.active_client.name}
  />

  ) : activeSection === "team" ? (
  <TeamAccessPage
    firmId={auth.active_firm!.firm_id}
    firmRole={auth.active_firm?.role ?? "accountant"}
    clients={auth.accessible_clients}
  />

  ) : activeSection === "settings" ? (
  <SettingsPage
    userName={auth.user.full_name}
    userEmail={auth.user.email}
    isActive={auth.user.is_active}
    userRole={auth.active_firm?.role ?? "Member"}
    firmName={auth.active_firm?.firm_name ?? "Your Firm"}
    firmSlug={auth.active_firm?.firm_slug}
    clientName={auth.active_client?.name ?? ""}
    clientGstin={auth.active_client?.gstin}
    clientStatus={auth.active_client?.status}
  />

        ) : activeSection === "clients" ? (
          <ClientsPage
            firmId={auth.active_firm!.firm_id}
            clients={auth.accessible_clients}
            onClientCreated={handleClientCreated}
            onSelectClient={handleSwitchClient}
          />
        ) : auth.active_client ? (
          <DashboardPage
            activeClient={activeClient}
            clients={auth.accessible_clients}
            onSelectClient={handleSwitchClient}
            onOpenClientSwitcher={() => setClientModalOpen(true)}
            onOpenUploadModal={() => setUploadModalOpen(true)}
            onOpenAssistant={() => setActiveSection("assistant")}
            onOpenMilestoneNote={(title, milestone, detail) =>
              setMilestoneModal({
                open: true,
                title,
                milestone,
                detail,
              })
            }
          />
        ) : (
          <div className="flex min-h-[65vh] items-center justify-center p-8">
            <div className="max-w-md text-center">
              <h2 className="text-xl font-semibold text-foreground">
                No client workspace selected
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Create or select a client workspace to get started.
              </p>
              <Button
                className="mt-5"
                onClick={() => setActiveSection("clients")}
              >
                <span className="mr-1">+</span>
                Create Client Workspace
              </Button>
            </div>
          </div>
        )}
      </AppShell>

      {/* Client Switcher */}
      <Modal
        open={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        title="Switch Client Workspace"
        description="Select a client workspace you have access to."
        footer={
          <Button
            variant="secondary"
            onClick={() => setClientModalOpen(false)}
          >
            Close
          </Button>
        }
      >
        <div className="space-y-2.5">
          {auth.accessible_clients.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No client workspaces are assigned to your account yet.
            </p>
          ) : (
            auth.accessible_clients.map((client) => {
              const selected = client.id === auth.active_client?.id;

              return (
                <button
                  key={client.id}
                  type="button"
                  disabled={switchingClient}
                  onClick={() => handleSwitchClient(client.id)}
                  className="flex w-full items-center justify-between rounded-control border border-border bg-surface px-3.5 py-3 text-left hover:border-border-strong hover:bg-surface-subtle disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      {client.name}
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 text-accent" />
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                      GSTIN {client.gstin ?? "Not provided"}
                    </div>
                  </div>

                  <Badge variant={selected ? "accent" : "neutral"}>
                    {selected ? "Active" : "Select"}
                  </Badge>
                </button>
              );
            })
          )}
        </div>
      </Modal>

      {/* Document Upload */}
      <Modal
        open={uploadModalOpen}
        onClose={handleCloseUpload}
        title="Upload Document"
        description={`Workspace: ${
          auth.active_client?.name ?? "No workspace selected"
        }`}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button
              variant="secondary"
              disabled={uploading}
              onClick={handleCloseUpload}
            >
              Close
            </Button>
            <Button
              disabled={
                !selectedFile ||
                uploading ||
                Boolean(uploadedDocument)
              }
              onClick={handleUpload}
            >
              {uploading ? "Uploading..." : "Upload Document"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setSelectedFile(file);
              setUploadedDocument(null);
              setUploadError("");
            }}
          />

          {!uploadedDocument ? (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-surface-subtle px-6 py-10 text-center hover:border-accent disabled:opacity-50"
            >
              <FileUp className="h-9 w-9 text-accent" />
              <span className="mt-3 text-sm font-semibold text-foreground">
                {selectedFile ? selectedFile.name : "Choose a document"}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                PDF, PNG or JPEG · Maximum 20 MB
              </span>
              <span className="mt-3 text-xs font-medium text-accent">
                Browse files
              </span>
            </button>
          ) : (
            <div className="rounded-control border border-border bg-surface-subtle p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                Upload successful
              </div>

              <p className="mt-2 break-all text-sm">
                {uploadedDocument.original_filename}
              </p>

              <Badge variant="accent">
                {uploadedDocument.status}
              </Badge>

              <p className="mt-2 text-xs text-muted-foreground">
                Document ID: {uploadedDocument.id}
              </p>
            </div>
          )}

          {uploadError && (
            <p className="text-sm text-destructive">{uploadError}</p>
          )}

          {uploading && (
            <p className="text-sm text-muted-foreground">
              Uploading document securely...
            </p>
          )}
        </div>
      </Modal>

      {/* Milestone Information */}
      <Modal
        open={milestoneModal.open}
        onClose={() =>
          setMilestoneModal((previous) => ({
            ...previous,
            open: false,
          }))
        }
        title={milestoneModal.title}
        description={milestoneModal.milestone}
        footer={
          <Button
            variant="primary"
            onClick={() =>
              setMilestoneModal((previous) => ({
                ...previous,
                open: false,
              }))
            }
          >
            Got it
          </Button>
        }
      >
        <div className="flex items-start gap-3 rounded-control border border-border bg-surface-subtle p-3.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p className="text-xs leading-5 text-foreground">
            {milestoneModal.detail}
          </p>
        </div>
      </Modal>
    </>
  );
}

export default App;
