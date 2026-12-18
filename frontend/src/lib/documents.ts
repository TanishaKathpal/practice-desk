
export type DocumentStatus =
  | "uploaded"
  | "queued"
  | "processing"
  | "ready"
  | "failed"
  | "review_required";

export interface UploadedDocument {
  id: string;
  client_workspace_id: string;
  original_filename: string;
  content_type: string;
  file_size: number;
  status: DocumentStatus;
  page_count: number | null;
  created_at: string;
}

export interface ExtractedField {
  value: string;
  source_page?: number;
  source_text?: string;
  review_required: boolean;
  corrected?: boolean;
}

export interface ExtractedLineItem {
  description: string;
  quantity: number;
  rate: string;
  amount: string;
  source_page: number;
  source_text: string;
  review_required: boolean;
}

export interface StructuredInvoiceData {
  document_type: string;
  fields: Record<string, ExtractedField>;
  line_items: ExtractedLineItem[];
}

export interface DocumentDetail extends UploadedDocument {
  extracted_data: {
    text?: string;
    pages?: Array<{
      page: number;
      text: string;
    }>;
    extraction_method?: string;
    structured_data?: StructuredInvoiceData;
    review?: {
      reviewed_by: string;
      reviewed_at: string;
      corrected_fields: string[];
    };
  };
  error_message: string | null;
  processed_at: string | null;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      Accept: "application/json",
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

export async function uploadDocument(
  clientId: string,
  file: File,
): Promise<UploadedDocument> {
  const formData = new FormData();
  formData.append("file", file);

  return apiRequest<UploadedDocument>(
    `/api/clients/${clientId}/documents`,
    {
      method: "POST",
      body: formData,
    },
  );
}

export async function listDocuments(
  clientId: string,
): Promise<UploadedDocument[]> {
  return apiRequest<UploadedDocument[]>(
    `/api/clients/${clientId}/documents`,
  );
}

export async function getDocument(
  clientId: string,
  documentId: string,
): Promise<DocumentDetail> {
  return apiRequest<DocumentDetail>(
    `/api/clients/${clientId}/documents/${documentId}`,
  );
}

export async function saveDocumentCorrections(
  clientId: string,
  documentId: string,
  fields: Record<string, string>,
): Promise<DocumentDetail> {
  return apiRequest<DocumentDetail>(
    `/api/clients/${clientId}/documents/${documentId}/review`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fields }),
    },
  );
}
