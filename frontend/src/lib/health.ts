export interface HealthStatusResponse {
  status: string;
  service: string;
  environment: string;
  version: string;
  timestamp: string;
}

export async function fetchBackendHealth(): Promise<{
  ok: boolean;
  data?: HealthStatusResponse;
  error?: string;
}> {
  try {
    const response = await fetch("/api/health", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { ok: false, error: `HTTP ${response.status}` };
    }
    const data = (await response.json()) as HealthStatusResponse;
    return { ok: data.status === "ok", data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Backend unreachable",
    };
  }
}
