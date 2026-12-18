
import * as React from "react";
import { Sidebar, type NavSectionId } from "@/components/layout/Sidebar";
import { TopNav, type PreviewViewState } from "@/components/layout/TopNav";
import type { PreviewClientWorkspace } from "@/data/previewDashboard";
import type { HealthStatusResponse } from "@/lib/health";

interface AppShellProps {
  activeSection: NavSectionId;
  activeClient: PreviewClientWorkspace;
  firmName: string;
  userName: string;
  userRole: string;
  health: {
    loading: boolean;
    ok: boolean;
    data?: HealthStatusResponse;
    error?: string;
  };
  viewState: PreviewViewState;
  onChangeViewState: (state: PreviewViewState) => void;
  onSelectSection: (item: {
    id: NavSectionId;
    label: string;
    milestoneTag?: string;
  }) => void;
  onOpenClientSwitcher: () => void;
  onOpenUploadModal: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  activeClient,
  firmName,
  userName,
  userRole,
  health,
  viewState,
  onChangeViewState,
  onSelectSection,
  onOpenClientSwitcher,
  onOpenUploadModal,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        activeSection={activeSection}
        activeClient={activeClient}
        firmName={firmName}
        userName={userName}
        userRole={userRole}
        onSelectSection={onSelectSection}
        onOpenClientSwitcher={onOpenClientSwitcher}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-[248px]">
        <TopNav
          activeClient={activeClient}
          firmName={firmName}
          health={health}
          viewState={viewState}
          onChangeViewState={onChangeViewState}
          onOpenClientSwitcher={onOpenClientSwitcher}
          onOpenUploadModal={onOpenUploadModal}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
