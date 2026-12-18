
export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
}

export interface FirmMembership {
  firm_id: string;
  firm_name: string;
  firm_slug: string;
  role: string;
  status: string;
}

export interface ClientWorkspace {
  id: string;
  firm_id: string;
  name: string;
  gstin: string | null;
  status: string;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  memberships: FirmMembership[];
  active_firm: FirmMembership | null;
  active_client: ClientWorkspace | null;
  accessible_clients: ClientWorkspace[];
}

export interface SignupPayload {
  email: string;
  password: string;
  full_name: string;
  firm_name: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

async function authRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`/api/auth/${endpoint}`, {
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
        : `Request failed (${response.status})`
    );
  }

  return data as T;
}

export const signup = (payload: SignupPayload) =>
  authRequest<AuthResponse>("signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const login = (payload: LoginPayload) =>
  authRequest<AuthResponse>("login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const getCurrentUser = () =>
  authRequest<AuthResponse>("me");

export const logout = () =>
  authRequest<{ status: string }>("logout", {
    method: "POST",
  });
export const switchClient = (client_id: string) =>
  authRequest<AuthResponse>("switch-client", {
    method: "POST",
    body: JSON.stringify({ client_id }),
  });