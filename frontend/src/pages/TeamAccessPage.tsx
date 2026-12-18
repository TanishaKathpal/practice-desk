
import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, UserMinus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ClientWorkspace } from "@/lib/clients";
import {
  addTeamMember,
  assignMemberToClient,
  getClientAssignments,
  getTeamMembers,
  removeMemberFromClient,
  updateTeamMember,
  type TeamMember,
  type ClientAssignment,
  type FirmRole,
  type MembershipStatus,
} from "@/lib/team";

interface Props {
  firmId: string;
  firmRole: string;
  clients: ClientWorkspace[];
}

const roles: FirmRole[] = ["admin", "accountant", "client_user"];
const statuses: MembershipStatus[] = ["active", "invited", "disabled"];

export default function TeamAccessPage({
  firmId,
  firmRole,
  clients,
}: Props) {
  const canManage = ["owner", "admin"].includes(firmRole);

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [assignments, setAssignments] = useState<ClientAssignment[]>([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<FirmRole>("accountant");
  const [showAddForm, setShowAddForm] = useState(false);
  const [assignUserId, setAssignUserId] = useState("");

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getTeamMembers(firmId);
      setMembers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load members.");
    } finally {
      setLoading(false);
    }
  }, [firmId]);

  const loadAssignments = useCallback(async () => {
    if (!selectedClient || !canManage) {
      setAssignments([]);
      return;
    }

    try {
      const data = await getClientAssignments(selectedClient);
      setAssignments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load assignments.");
    }
  }, [selectedClient, canManage]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleAddMember = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await addTeamMember(firmId, {
        email,
        full_name: fullName || undefined,
        password: password || undefined,
        role: newRole,
      });

      setEmail("");
      setFullName("");
      setPassword("");
      setNewRole("accountant");
      setShowAddForm(false);
      setSuccess("Team member added successfully.");
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add member.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMember = async (
    userId: string,
    payload: { role?: FirmRole; status?: MembershipStatus },
  ) => {
    setError("");
    setSuccess("");

    try {
      await updateTeamMember(firmId, userId, payload);
      setSuccess("Member details updated.");
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
      await loadMembers();
    }
  };

  const handleAssign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedClient || !assignUserId) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await assignMemberToClient(selectedClient, assignUserId);
      setAssignUserId("");
      setSuccess("Client access assigned successfully.");
      await loadAssignments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to assign access.");
    } finally {
      setSaving(false);
    }
  };

  const handleUnassign = async (userId: string) => {
    if (!selectedClient) return;

    setError("");
    setSuccess("");

    try {
      await removeMemberFromClient(selectedClient, userId);
      setSuccess("Client access removed.");
      await loadAssignments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove access.");
    }
  };

  const availableMembers = members.filter(
    (member) =>
      member.status === "active" &&
      !assignments.some((assignment) => assignment.user_id === member.user_id),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Team & Access</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage firm members, roles and client workspace permissions.
          </p>
        </div>

        <Button variant="secondary" onClick={() => {
          void loadMembers();
          void loadAssignments();
        }}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {!canManage && (
        <div className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
          You have read-only access to firm members. Only firm owners and admins
          can manage members and client assignments.
        </div>
      )}

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Users className="h-5 w-5" />
              Firm Members
            </h2>
            <p className="text-sm text-muted-foreground">
              {members.length} registered member(s)
            </p>
          </div>

          {canManage && (
            <Button onClick={() => setShowAddForm((value) => !value)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Member
            </Button>
          )}
        </div>

        {showAddForm && canManage && (
          <form
            onSubmit={handleAddMember}
            className="mb-5 grid gap-3 rounded-lg border border-border bg-surface-subtle p-4 md:grid-cols-2"
          >
            <input
              required
              type="email"
              placeholder="Member email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            />

            <input
              placeholder="Full name (required for new users)"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            />

            <input
              type="password"
              minLength={8}
              placeholder="Initial password (optional)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            />

            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as FirmRole)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              {roles.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
              {firmRole === "owner" && (
                <option value="owner">owner</option>
              )}
            </select>

            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Adding..." : "Add Member"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading members...
          </p>
        ) : members.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No team members found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-3">Member</th>
                  <th className="py-3">Role</th>
                  <th className="py-3">Status</th>
                  {canManage && <th className="py-3">Manage</th>}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const protectedOwner =
                    member.role === "owner" && firmRole !== "owner";

                  return (
                    <tr key={member.membership_id} className="border-b border-border">
                      <td className="py-3">
                        <div className="font-medium">{member.full_name}</div>
                        <div className="text-xs text-muted-foreground">{member.email}</div>
                      </td>

                      <td className="py-3">
                        {canManage && !protectedOwner ? (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              void handleUpdateMember(member.user_id, {
                                role: e.target.value as FirmRole,
                              })
                            }
                            className="rounded-md border border-border bg-background px-2 py-1 capitalize"
                          >
                            {roles.map((role) => (
                              <option key={role} value={role}>{role}</option>
                            ))}
                            {firmRole === "owner" && (
                              <option value="owner">owner</option>
                            )}
                          </select>
                        ) : (
                          <span className="capitalize">{member.role}</span>
                        )}
                      </td>

                      <td className="py-3">
                        {canManage && !protectedOwner ? (
                          <select
                            value={member.status}
                            onChange={(e) =>
                              void handleUpdateMember(member.user_id, {
                                status: e.target.value as MembershipStatus,
                              })
                            }
                            className="rounded-md border border-border bg-background px-2 py-1 capitalize"
                          >
                            {statuses.map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                        ) : (
                          <Badge variant={member.status === "active" ? "accent" : "neutral"}>
                            {member.status}
                          </Badge>
                        )}
                      </td>

                      {canManage && (
                        <td className="py-3 text-xs text-muted-foreground">
                          {protectedOwner ? "Owner protected" : "Editable"}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">Client Workspace Access</h2>
          <p className="text-sm text-muted-foreground">
            Assign active firm members to individual client workspaces.
          </p>
        </div>

        <label className="mb-2 block text-sm font-medium">Select client workspace</label>
        <select
          value={selectedClient}
          onChange={(e) => setSelectedClient(e.target.value)}
          className="mb-4 w-full max-w-md rounded-md border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">Choose a client</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>{client.name}</option>
          ))}
        </select>

        {selectedClient && canManage && (
          <>
            <form onSubmit={handleAssign} className="mb-5 flex flex-wrap gap-2">
              <select
                required
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                className="min-w-[220px] flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select a firm member</option>
                {availableMembers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.full_name} ({member.email})
                  </option>
                ))}
              </select>

              <Button type="submit" disabled={saving || !assignUserId}>
                Assign Access
              </Button>
            </form>

            <h3 className="mb-3 text-sm font-semibold">
              Assigned Members ({assignments.length})
            </h3>

            {assignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No members explicitly assigned to this client.
              </p>
            ) : (
              <div className="space-y-2">
                {assignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{assignment.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {assignment.email} · {assignment.role}
                      </p>
                    </div>

                    <Button
                      variant="secondary"
                      onClick={() => void handleUnassign(assignment.user_id)}
                    >
                      <UserMinus className="mr-2 h-4 w-4" />
                      Remove Access
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {selectedClient && !canManage && (
          <p className="text-sm text-muted-foreground">
            Client assignment management requires firm admin or owner access.
          </p>
        )}

        {!selectedClient && (
          <p className="text-sm text-muted-foreground">
            Select a client workspace to view its assigned members.
          </p>
        )}
      </section>
    </div>
  );
}
