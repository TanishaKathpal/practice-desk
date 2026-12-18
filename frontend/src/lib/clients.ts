
export interface ClientWorkspace {
  id: string;
  firm_id: string;
  name: string;
  gstin: string | null;
  status: string;
  created_at: string;
}

export interface FirmMember {
  membership_id: string;
  firm_id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  created_at: string;
}

export interface CreateClientPayload {
  name: string;
  gstin: string | null;
  assigned_user_ids: string[];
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

export function getClients() {
  return apiRequest<ClientWorkspace[]>("/api/clients");
}

export function getFirmMembers(firmId: string) {
  return apiRequest<FirmMember[]>(`/api/firms/${firmId}/members`);
}

export function createClient(payload: CreateClientPayload) {
  return apiRequest<ClientWorkspace>("/api/clients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
