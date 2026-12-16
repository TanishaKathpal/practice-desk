/**
 * Temporary static design-preview data for Milestone 2 layout review only.
 * Replaced by live multi-tenant API queries in Milestones 3–8.
 */

export type PreviewDocumentStatus = "Ready" | "Processing" | "Queued" | "Failed";

export interface PreviewClientWorkspace {
  id: string;
  name: string;
  gstin: string;
  readyCount: number;
  processingCount: number;
  flaggedCount: number;
  lastActivity: string;
}

export interface PreviewDocumentRow {
  id: string;
  filename: string;
  clientId: string;
  docType: "Tax Invoice" | "Credit Note" | "Agreement" | "Registration" | "Register";
  pages: number;
  status: PreviewDocumentStatus;
  stageNote: string;
  warningsCount: number;
  updatedAt: string;
}

export interface PreviewReviewItem {
  id: string;
  documentName: string;
  clientName: string;
  severity: "warning" | "failed";
  summary: string;
  pageRef: string;
}

export const PREVIEW_FIRM = {
  id: "firm-preview-1",
  name: "Mehta & Associates LLP",
  planLabel: "Practice Workspace",
  memberName: "Riya Sharma",
  memberRole: "Senior Partner",
  memberInitials: "RS",
};

export const PREVIEW_CLIENTS: PreviewClientWorkspace[] = [
  {
    id: "juniper-transit",
    name: "Juniper Transit Ltd",
    gstin: "27AABCJ4821K1Z9",
    readyCount: 11,
    processingCount: 1,
    flaggedCount: 2,
    lastActivity: "4m ago",
  },
  {
    id: "meridian-venue",
    name: "Meridian Venue Works",
    gstin: "29AABCM7310D1Z2",
    readyCount: 8,
    processingCount: 1,
    flaggedCount: 1,
    lastActivity: "18m ago",
  },
  {
    id: "cedar-fulfilment",
    name: "Cedar Fulfilment Pvt Ltd",
    gstin: "07AABCC9182F1Z5",
    readyCount: 6,
    processingCount: 0,
    flaggedCount: 1,
    lastActivity: "1h ago",
  },
];

export const PREVIEW_DOCUMENTS: PreviewDocumentRow[] = [
  {
    id: "doc-prev-101",
    filename: "01_steel_tax_invoice.pdf",
    clientId: "juniper-transit",
    docType: "Tax Invoice",
    pages: 2,
    status: "Ready",
    stageNote: "Indexed · 6 line items reconciled",
    warningsCount: 0,
    updatedAt: "Today, 19:42",
  },
  {
    id: "doc-prev-102",
    filename: "02_timber_handwritten_scan.pdf",
    clientId: "juniper-transit",
    docType: "Tax Invoice",
    pages: 2,
    status: "Ready",
    stageNote: "Total mismatch + handwritten margin note",
    warningsCount: 2,
    updatedAt: "Today, 19:38",
  },
  {
    id: "doc-prev-103",
    filename: "03_safety_footwear_invoice.pdf",
    clientId: "juniper-transit",
    docType: "Tax Invoice",
    pages: 1,
    status: "Processing",
    stageNote: "OCR & table extraction (attempt 1/3)",
    warningsCount: 0,
    updatedAt: "Just now",
  },
  {
    id: "doc-prev-104",
    filename: "04_GST_sectionwise_invoice_register.pdf",
    clientId: "meridian-venue",
    docType: "Register",
    pages: 9,
    status: "Ready",
    stageNote: "Indexed · 173 rows structured",
    warningsCount: 0,
    updatedAt: "Today, 18:55",
  },
  {
    id: "doc-prev-105",
    filename: "03_manufacturer_registration_scan.pdf",
    clientId: "meridian-venue",
    docType: "Registration",
    pages: 1,
    status: "Queued",
    stageNote: "Waiting for worker lease",
    warningsCount: 0,
    updatedAt: "Today, 19:45",
  },
  {
    id: "doc-prev-106",
    filename: "02_vendor_agreement_24_pages.pdf",
    clientId: "cedar-fulfilment",
    docType: "Agreement",
    pages: 24,
    status: "Ready",
    stageNote: "Indexed · 84 clause chunks",
    warningsCount: 0,
    updatedAt: "Today, 17:20",
  },
  {
    id: "doc-prev-107",
    filename: "corrupted_invoice_expected_failure.pdf",
    clientId: "juniper-transit",
    docType: "Tax Invoice",
    pages: 0,
    status: "Failed",
    stageNote: "Extraction failed · Invalid PDF trailer",
    warningsCount: 1,
    updatedAt: "Today, 19:15",
  },
];

export const PREVIEW_REVIEW_ITEMS: PreviewReviewItem[] = [
  {
    id: "rev-1",
    documentName: "02_timber_handwritten_scan.pdf",
    clientName: "Juniper Transit Ltd",
    severity: "warning",
    summary: "Displayed total differs from extracted row sum by ₹1,500; handwritten note flagged.",
    pageRef: "Page 2",
  },
  {
    id: "rev-2",
    documentName: "corrupted_invoice_expected_failure.pdf",
    clientName: "Juniper Transit Ltd",
    severity: "failed",
    summary: "Extraction stage failed after 3 attempts (unreadable byte stream). Other jobs unaffected.",
    pageRef: "Document",
  },
  {
    id: "rev-3",
    documentName: "03_mixed_packet_handwritten_receiving_log.pdf",
    clientName: "Cedar Fulfilment Pvt Ltd",
    severity: "warning",
    summary: "1 ambiguous handwritten quantity cell flagged for accountant confirmation.",
    pageRef: "Page 3",
  },
];
