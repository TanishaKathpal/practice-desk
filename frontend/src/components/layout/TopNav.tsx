
import { ChevronDown, Menu, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PreviewClientWorkspace } from "@/data/previewDashboard";
import type { HealthStatusResponse } from "@/lib/health";

export type PreviewViewState = "populated" | "loading" | "empty";

interface TopNavProps {
  activeClient: PreviewClientWorkspace;
  firmName?: string;
  health: {
    loading: boolean;
    ok: boolean;
    data?: HealthStatusResponse;
    error?: string;
  };
  viewState: PreviewViewState;
  onChangeViewState: (state: PreviewViewState) => void;
  onOpenClientSwitcher: () => void;
  onOpenUploadModal: () => void;
  onOpenMobileMenu: () => void;
}

export function TopNav({
  activeClient,
  firmName = "Your Firm",
  health,
  onOpenClientSwitcher,
  onOpenUploadModal,
  onOpenMobileMenu,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
      {/* Firm and Client */}
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden truncate text-muted-foreground sm:inline">
            {firmName}
          </span>

          <span className="hidden text-border-strong sm:inline">/</span>

          <button
            type="button"
            onClick={onOpenClientSwitcher}
            className="inline-flex min-w-0 items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 py-1.5 text-[13px] font-medium text-foreground shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-subtle"
          >
            <span className="max-w-[180px] truncate sm:max-w-[240px]">
              {activeClient.name}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Backend Health and Upload */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div
          className="hidden items-center gap-2 rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs md:flex"
          title={
            health.ok && health.data
              ? `${health.data.service} v${health.data.version} (${health.data.environment})`
              : health.error || "Checking API health"
          }
        >
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              health.loading
                ? "bg-amber-400"
                : health.ok
                  ? "bg-emerald-500"
                  : "bg-red-500",
            )}
          />

          <span className="font-medium text-foreground">
            {health.loading
              ? "Checking API"
              : health.ok
                ? "API Connected"
                : "API Offline"}
          </span>
        </div>

        <Button variant="primary" size="md" onClick={onOpenUploadModal}>
          <Upload className="h-4 w-4" />
          <span className="hidden sm:inline">Upload Batch</span>
        </Button>
      </div>
    </header>
  );
}
