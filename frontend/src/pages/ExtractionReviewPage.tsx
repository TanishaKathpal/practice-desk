
import * as React from "react";
import {
  getDocument,
  saveDocumentCorrections,
  type DocumentDetail,
  type ExtractedField,
} from "@/lib/documents";

interface ExtractionReviewPageProps {
  clientId: string;
  documentId: string;
  onBack: () => void;
}

const FIELD_LABELS: Record<string, string> = {
  vendor: "Vendor Name",
  invoice_number: "Invoice Number",
  invoice_date: "Invoice Date",
  gstin: "GSTIN",
  subtotal: "Subtotal",
  gst_amount: "GST Amount",
  grand_total: "Grand Total",
};

export default function ExtractionReviewPage({
  clientId,
  documentId,
  onBack,
}: ExtractionReviewPageProps) {
  const [document, setDocument] =
    React.useState<DocumentDetail | null>(null);
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  const loadDocument = React.useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getDocument(clientId, documentId);
      setDocument(result);

      const fields = result.extracted_data?.structured_data?.fields ?? {};
      const initialValues: Record<string, string> = {};

      Object.entries(fields).forEach(([key, field]) => {
        initialValues[key] = field.value ?? "";
      });

      setValues(initialValues);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load document."
      );
    } finally {
      setLoading(false);
    }
  }, [clientId, documentId]);

  React.useEffect(() => {
    void loadDocument();
  }, [loadDocument]);

  const handleSave = async () => {
    if (!document || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const originalFields =
        document.extracted_data?.structured_data?.fields ?? {};

      const corrections: Record<string, string> = {};

      Object.entries(values).forEach(([key, value]) => {
        if (value !== (originalFields[key]?.value ?? "")) {
          corrections[key] = value;
        }
      });

      if (Object.keys(corrections).length === 0) {
        setSuccess("No changes to save.");
        return;
      }

      await saveDocumentCorrections(
        clientId,
        documentId,
        corrections
      );

      setSuccess("Corrections saved successfully.");
      await loadDocument();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save corrections."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Loading extraction details...
      </div>
    );
  }

  if (!document) {
    return (
      <div className="space-y-4">
        <button onClick={onBack} className="text-sm text-indigo-600">
          ← Back to documents
        </button>
        <p className="text-sm text-red-600">
          {error || "Document not found."}
        </p>
      </div>
    );
  }

  const structured = document.extracted_data?.structured_data;
  const fields = structured?.fields ?? {};
  const lineItems = structured?.line_items ?? [];
  const extractedText = document.extracted_data?.text ?? "";

  const flaggedCount = Object.values(fields).filter(
    (field) => field.review_required
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            onClick={onBack}
            className="mb-2 text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >
            ← Back to documents
          </button>
          <h1 className="text-2xl font-semibold text-slate-900">
            Extraction Review
          </h1>
          <p className="mt-1 break-all text-sm text-slate-500">
            {document.original_filename}
          </p>
        </div>

        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">
          {document.status.replace(/_/g, " ")}
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {!structured ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-800">
            Structured extraction is not available
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            This document may still be processing or may not contain invoice fields.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Extracted fields</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {Object.keys(fields).length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Needs review</p>
              <p className="mt-1 text-2xl font-semibold text-orange-600">
                {flaggedCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Line items</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {lineItems.length}
              </p>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Extracted invoice fields
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Verify the values and correct inaccurate information.
                </p>
              </div>
              <span className="text-xs text-slate-400">
                {structured.document_type}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {Object.entries(fields).map(([key, field]: [string, ExtractedField]) => (
                <div key={key}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor={`field-${key}`}
                      className="text-sm font-medium text-slate-700"
                    >
                      {FIELD_LABELS[key] ?? key.replace(/_/g, " ")}
                    </label>
                    {field.review_required && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-700">
                        Verify
                      </span>
                    )}
                    {field.corrected && (
                      <span className="text-xs text-emerald-600">
                        Corrected
                      </span>
                    )}
                  </div>

                  <input
                    id={`field-${key}`}
                    value={values[key] ?? ""}
                    onChange={(event) =>
                      setValues((previous) => ({
                        ...previous,
                        [key]: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />

                  {field.source_page && (
                    <p className="mt-1 text-xs text-slate-400">
                      Source: Page {field.source_page}
                    </p>
                  )}

                  {field.source_text && (
                    <p className="mt-1 rounded bg-slate-50 p-2 text-xs text-slate-500">
                      Evidence: {field.source_text}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={handleSave}
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Corrections"}
              </button>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-5">
              <h2 className="font-semibold text-slate-900">
                Extracted line items
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Review the extracted item details and their source evidence.
              </p>
            </div>

            {lineItems.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                No line items were detected.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Rate</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lineItems.map((item, index) => (
                      <tr key={index}>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {item.description}
                        </td>
                        <td className="px-4 py-3">{item.quantity}</td>
                        <td className="px-4 py-3">{item.rate}</td>
                        <td className="px-4 py-3">{item.amount}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          Page {item.source_page}
                          {item.review_required && (
                            <span className="ml-1 text-orange-600">
                              · Verify
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">
          Original extracted text
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          OCR output retained for traceability.
        </p>
        <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-xs leading-6 text-slate-700">
          {extractedText || "No extracted text available."}
        </pre>
      </section>
    </div>
  );
}
