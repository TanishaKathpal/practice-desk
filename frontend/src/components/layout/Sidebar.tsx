import {
  Activity,
  Building2,
  CheckSquare,
  FileSearch,
  FileText,
  LayoutDashboard,
  MessageSquareText,
  Quote,
  Settings,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PreviewClientWorkspace } from "@/data/previewDashboard";
import { PREVIEW_FIRM } from "@/data/previewDashboard";

export type NavSectionId =
  | "dashboard"
  | "documents"
  | "queue"
  | "extraction"
  | "assistant"
  | "citations"
  | "clients"
  | "team"
  | "settings";

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  milestoneTag?: string;
}

const WORKSPACE_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "documents", label: "Documents", icon: FileText, badge: "7", milestoneTag: "M4" },
  { id: "queue", label: "Processing Queue", icon: Activity, badge: "2", milestoneTag: "M5" },
  { id: "extraction", label: "Extraction Review", icon: FileSearch, milestoneTag: "M6" },
  { id: "assistant", label: "AI Assistant", icon: MessageSquareText, milestoneTag: "M7" },
  { id: "citations", label: "Citations", icon: Quote, milestoneTag: "M8" },
];

const PRACTICE_NAV: NavItem[] = [
  { id: "clients", label: "Client Workspaces", icon: Building2, milestoneTag: "M3" },
  { id: "team", label: "Team & Access", icon: Users, milestoneTag: "M3" },
  { id: "settings", label: "Settings", icon: Settings, milestoneTag: "M3" },
];

interface SidebarProps {
  activeSection: NavSectionId;
  activeClient: PreviewClientWorkspace;
  onSelectSection: (item: NavItem) => void;
  onOpenClientSwitcher: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  activeClient,
  onSelectSection,
  onOpenClientSwitcher,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderNavGroup = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {title}
      </div>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectSection(item);
              onCloseMobile();
            }}
            className={cn(
              "group flex w-full items-center justify-between rounded-control px-2.5 py-2 text-left text-[13px] font-medium transition-colors",
              isActive
                ? "bg-accent-soft text-accent"
                : "text-foreground/80 hover:bg-surface-subtle hover:text-foreground",
            )}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-accent" : "text-muted-foreground group-hover:text-foreground",
                )}
              />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge ? (
              <span
                className={cn(
                  "ml-2 rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                  isActive
                    ? "bg-white text-accent"
                    : "bg-surface-subtle text-muted-foreground border border-border",
                )}
              >
                {item.badge}
              </span>
            ) : item.milestoneTag ? (
              <span className="ml-2 font-mono text-[10px] text-muted-foreground/80">
                {item.milestoneTag}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <aside className="flex h-full w-[248px] flex-col border-r border-border bg-surface">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-control bg-accent text-white shadow-subtle">
            <CheckSquare className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-[-0.01em] text-foreground">
                Practice Desk
              </span>
            </div>
            <span className="block text-[11px] text-muted-foreground">
              Document Intelligence
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-control p-1 text-muted-foreground hover:bg-surface-subtle lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Active Tenant & Client Context */}
      <div className="border-b border-border p-3">
        <button
          type="button"
          onClick={onOpenClientSwitcher}
          className="w-full rounded-control border border-border bg-surface-subtle px-3 py-2 text-left transition-colors hover:border-border-strong hover:bg-background"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">
              {PREVIEW_FIRM.name}
            </span>
            <span className="h-2 w-2 rounded-full bg-[#10B981]" title="Active tenant" />
          </div>
          <div className="mt-0.5 truncate text-[13px] font-semibold text-foreground">
            {activeClient.name}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            {activeClient.gstin}
          </div>
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {renderNavGroup("Workspace", WORKSPACE_NAV)}
        {renderNavGroup("Practice", PRACTICE_NAV)}
      </nav>

      {/* Member Footer */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2.5 rounded-control px-2 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-accent-soft text-xs font-semibold text-accent">
            {PREVIEW_FIRM.memberInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-foreground">
              {PREVIEW_FIRM.memberName}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {PREVIEW_FIRM.memberRole}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {sidebarContent}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#17243B]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
