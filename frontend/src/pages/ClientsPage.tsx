
import * as React from "react";
import { Building2, Plus, Users, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createClient,
  getFirmMembers,
  type ClientWorkspace,
  type FirmMember,
} from "@/lib/clients";

interface ClientsPageProps {
  firmId: string;
  clients: ClientWorkspace[];
  onClientCreated: (client: ClientWorkspace) => Promise<void>;
  onSelectClient: (clientId: string) => void;
}

export function ClientsPage({
  firmId,
  clients,
  onClientCreated,
  onSelectClient,
}: ClientsPageProps) {
  const [members, setMembers] = React.useState<FirmMember[]>([]);
  const [loadingMembers, setLoadingMembers] = React.useState(true);

  const [name, setName] = React.useState("");
  const [gstin, setGstin] = React.useState("");
  const [assignedUsers, setAssignedUsers] = React.useState<string[]>([]);

  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;

    getFirmMembers(firmId)
      .then((data) => {
        if (!cancelled) setMembers(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load firm members.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMembers(false);
      });

    return () => {
      cancelled = true;
    };
  }, [firmId]);

  const toggleMember = (userId: string) => {
    setAssignedUsers((previous) =>
      previous.includes(userId)
        ? previous.filter((id) => id !== userId)
        : [...previous, userId],
    );
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (name.trim().length < 2) {
      setError("Client name must contain at least 2 characters.");
      return;
    }

    try {
      setCreating(true);

      const client = await createClient({
        name: name.trim(),
        gstin: gstin.trim() || null,
        assigned_user_ids: assignedUsers,
      });

      setName("");
      setGstin("");
      setAssignedUsers([]);
      setSuccess("Client workspace created successfully.");

      await onClientCreated(client);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create client workspace.",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Client Workspaces
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your firm's clients and control workspace access.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-sm">
          <Building2 className="h-4 w-4 text-accent" />
          <span>{clients.length} client{clients.length === 1 ? "" : "s"}</span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]">
        {/* Create Client Form */}
        <section className="rounded-card border border-border bg-surface p-5 shadow-subtle">
          <div className="mb-5 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Create Client Workspace
              </h2>
              <p className="text-xs text-muted-foreground">
                Add a client to your accounting firm.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label
                htmlFor="client-name"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Client Name *
              </label>
              <input
                id="client-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Juniper Industries"
                required
                minLength={2}
                maxLength={200}
                className="w-full rounded-control border border-border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/10"
              />
            </div>

            <div>
              <label
                htmlFor="client-gstin"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                GSTIN
                <span className="ml-1 font-normal text-muted-foreground">
                  (Optional)
                </span>
              </label>
              <input
                id="client-gstin"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="e.g. 27AABCJ4821K1Z9"
                maxLength={32}
                className="w-full rounded-control border border-border bg-background px-3 py-2.5 text-sm uppercase outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/10"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">
                  Assign Team Members
                </label>
                <span className="text-xs text-muted-foreground">
                  Optional
                </span>
              </div>

              <div className="max-h-48 space-y-2 overflow-y-auto rounded-control border border-border p-3">
                {loadingMembers ? (
                  <p className="text-sm text-muted-foreground">
                    Loading team members...
                  </p>
                ) : members.filter((member) => member.status === "active").length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No active team members found.
                  </p>
                ) : (
                  members
                    .filter((member) => member.status === "active")
                    .map((member) => (
                      <label
                        key={member.user_id}
                        className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-subtle"
                      >
                        <input
                          type="checkbox"
                          checked={assignedUsers.includes(member.user_id)}
                          onChange={() => toggleMember(member.user_id)}
                          className="h-4 w-4 accent-indigo-600"
                        />

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {member.full_name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {member.email}
                          </p>
                        </div>

                        <span className="text-xs capitalize text-muted-foreground">
                          {member.role}
                        </span>
                      </label>
                    ))
                )}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                You can also assign members later.
              </p>
            </div>

            {error && (
              <p className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}

            {success && (
              <p className="rounded-control border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {success}
              </p>
            )}

            <Button
            type="submit"
            variant="primary"
            disabled={creating || loadingMembers}
            className="w-full"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Client Workspace
                </>
              )}
            </Button>
          </form>
        </section>

        {/* Client List */}
        <section className="rounded-card border border-border bg-surface p-5 shadow-subtle">
          <div className="mb-5 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Your Clients
              </h2>
              <p className="text-xs text-muted-foreground">
                Accessible client workspaces in this firm.
              </p>
            </div>
          </div>

          {clients.length === 0 ? (
            <div className="flex min-h-52 flex-col items-center justify-center rounded-control border border-dashed border-border bg-surface-subtle px-4 text-center">
              <Building2 className="h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium text-foreground">
                No client workspaces yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Create your first client workspace using the form.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {clients.map((client) => (
                <div
                  key={client.id}
                  className="rounded-control border border-border p-3.5 transition-colors hover:border-border-strong"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-foreground">
                        {client.name}
                      </h3>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        GSTIN: {client.gstin || "Not provided"}
                      </p>
                    </div>

                    <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {client.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Created{" "}
                      {new Date(client.created_at).toLocaleDateString()}
                    </span>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onSelectClient(client.id)}
                    >
                      Open Workspace
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
