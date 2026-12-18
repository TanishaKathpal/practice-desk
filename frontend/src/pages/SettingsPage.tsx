
import {
  UserRound,
  Building2,
  BriefcaseBusiness,
  ShieldCheck,
  Settings as SettingsIcon,
  CheckCircle2,
} from "lucide-react";

interface SettingsPageProps {
  userName: string;
  userEmail: string;
  isActive: boolean;
  userRole: string;
  firmName: string;
  firmSlug?: string;
  clientName: string;
  clientGstin?: string | null;
  clientStatus?: string;
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="break-all text-right text-sm font-medium text-foreground">
        {value}
      </span>
    </div>
  );
}

export default function SettingsPage({
  userName,
  userEmail,
  isActive,
  userRole,
  firmName,
  firmSlug,
  clientName,
  clientGstin,
  clientStatus,
}: SettingsPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <SettingsIcon className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your account, firm and workspace information.
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-surface p-5 shadow-subtle">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
              <UserRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">
                Profile Information
              </h2>
              <p className="text-xs text-muted-foreground">
                Your registered account details
              </p>
            </div>
          </div>

          <InfoRow label="Full Name" value={userName || "Not available"} />
          <InfoRow label="Email Address" value={userEmail || "Not available"} />
          <InfoRow label="Firm Role" value={userRole || "Member"} />

          <div className="flex items-center justify-between border-b border-border py-3 last:border-0">
            <span className="text-sm text-muted-foreground">
              Account Status
            </span>
            <span className={`flex items-center gap-1.5 text-sm font-medium ${isActive ? "text-emerald-700" : "text-red-600"}`}>
              <CheckCircle2 className="h-4 w-4" />
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>
        </section>

        <section className="rounded-card border border-border bg-surface p-5 shadow-subtle">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">
                Firm Information
              </h2>
              <p className="text-xs text-muted-foreground">
                Your accounting practice
              </p>
            </div>
          </div>

          <InfoRow label="Firm Name" value={firmName || "Not available"} />
          <InfoRow label="Firm Slug" value={firmSlug || "Not available"} />
          <InfoRow label="Your Role" value={userRole || "Member"} />
        </section>

        <section className="rounded-card border border-border bg-surface p-5 shadow-subtle lg:col-span-2">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
              <BriefcaseBusiness className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">
                Active Client Workspace
              </h2>
              <p className="text-xs text-muted-foreground">
                Your currently selected client
              </p>
            </div>
          </div>

          <InfoRow
            label="Client Name"
            value={clientName || "No client selected"}
          />
          <InfoRow
            label="GSTIN"
            value={clientGstin || "Not provided"}
          />
          <InfoRow
            label="Workspace Status"
            value={clientStatus || "Not available"}
          />
        </section>
      </div>

      <section className="rounded-card border border-border bg-surface-subtle p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Account & Security
            </h3>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              Your account uses authenticated sessions, firm memberships
              and client-level access controls. Access to client data is
              restricted according to your assigned permissions.
            </p>
          </div>
        </div>
      </section>

      <p className="text-center text-xs text-muted-foreground">
        Practice Desk · Account Settings
      </p>
    </div>
  );
}
