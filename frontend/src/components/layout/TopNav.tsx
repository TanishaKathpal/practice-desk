import { ChevronDown, Menu, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PreviewClientWorkspace } from "@/data/previewDashboard";
import { PREVIEW_FIRM } from "@/data/previewDashboard";
import type { HealthStatusResponse } from "@/lib/health";

export type PreviewViewState = "populated" | "loading" | "empty";

interface TopNavProps {
  activeClient: PreviewClientWorkspace;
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
  health,
  viewState,
  onChangeViewState,
  onOpenClientSwitcher,
  onOpenUploadModal,
  onOpenMobileMenu,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
      {/* Left: Mobile Menu + Tenant / Client Breadcrumb */}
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
            {PREVIEW_FIRM.name}
          </span>
          <span className="hidden text-border-strong sm:inline">/</span>
          <button
            type="button"
            onClick={onOpenClientSwitcher}
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 py-1.5 text-[13px] font-medium text-foreground shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-subtle"
          >
            <span className="truncate max-w-[180px] sm:max-w-[240px]">{activeClient.name}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Right: Backend Health + Preview State Switcher + Upload CTA */}
      <div className="flex items-center gap-2.5">
        {/* Real Backend Health Indicator */}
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
                  ? "bg-[#10B981]"
                  : "bg-[#EF4444]",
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

        {/* Preview State Controls (Populated / Loading / Empty) */}
        <div
          className="hidden items-center rounded-control border border-border bg-surface-subtle p-0.5 sm:inline-flex"
          role="group"
          aria-label="Preview state switcher"
        >
          {(["populated", "loading", "empty"] as PreviewViewState[]).map((state) => (
            <button
              key={state}
              type="button"
              onClick={() => onChangeViewState(state)}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                viewState === state
                  ? "bg-surface text-foreground shadow-subtle"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {state}
            </button>
          ))}
        </div>

        <Button variant="primary" size="md" onClick={onOpenUploadModal}>
          <Upload className="h-4 w-4" />
          <span>Upload Batch</span>
        </Button>
      </div>
    </header>
  );
}
