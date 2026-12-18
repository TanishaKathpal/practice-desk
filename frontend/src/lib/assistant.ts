
export interface AssistantCitation {
  source: string;
  document_id: string;
  document_name: string;
  page: number;
  excerpt: string;
}

export interface AssistantResponse {
  answer: string;
  citations: AssistantCitation[];
  model: string;
}

export async function askAssistant(
  clientId: string,
  question: string,
): Promise<AssistantResponse> {
  const response = await fetch(
    `/api/clients/${clientId}/assistant/ask`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question }),
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : `Unable to get an answer (${response.status}).`,
    );
  }

  return data as AssistantResponse;
}
