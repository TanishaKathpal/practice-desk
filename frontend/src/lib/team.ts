
export type FirmRole =
  | "owner"
  | "admin"
  | "accountant"
  | "client_user";

export type MembershipStatus =
  | "active"
  | "invited"
  | "disabled";

export interface TeamMember {
  membership_id: string;
  firm_id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: FirmRole;
  status: MembershipStatus;
  created_at: string;
}

export interface AddMemberPayload {
  email: string;
  full_name?: string;
  password?: string;
  role: FirmRole;
}

export interface UpdateMemberPayload {
  role?: FirmRole;
  status?: MembershipStatus;
}

export interface ClientAssignment {
  id: string;
  firm_id: string;
  client_workspace_id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  assigned_by: string | null;
  created_at: string;
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(endpoint, {
    ...options,
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : `Request failed (${response.status})`,
    );
  }

  return data as T;
}

// Firm members

export function getTeamMembers(firmId: string) {
  return apiRequest<TeamMember[]>(
    `/api/firms/${encodeURIComponent(firmId)}/members`,
  );
}

export function addTeamMember(
  firmId: string,
  payload: AddMemberPayload,
) {
  return apiRequest<TeamMember>(
    `/api/firms/${encodeURIComponent(firmId)}/members`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export function updateTeamMember(
  firmId: string,
  userId: string,
  payload: UpdateMemberPayload,
) {
  return apiRequest<TeamMember>(
    `/api/firms/${encodeURIComponent(firmId)}/members/${encodeURIComponent(userId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

// Client assignments

export function getClientAssignments(clientId: string) {
  return apiRequest<ClientAssignment[]>(
    `/api/clients/${encodeURIComponent(clientId)}/assignments`,
  );
}

export function assignMemberToClient(
  clientId: string,
  userId: string,
) {
  return apiRequest<ClientAssignment>(
    `/api/clients/${encodeURIComponent(clientId)}/assignments`,
    {
      method: "POST",
      body: JSON.stringify({ user_id: userId }),
    },
  );
}

export function removeMemberFromClient(
  clientId: string,
  userId: string,
) {
  return apiRequest<{ status: string }>(
    `/api/clients/${encodeURIComponent(clientId)}/assignments/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
    },
  );
}
