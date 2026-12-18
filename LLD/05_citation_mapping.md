# Practice Desk — Citation Mapping and Evidence Traceability

## 1. Overview

Practice Desk provides source references alongside AI-generated answers so users can verify information against the original client documents.

The assistant retrieves relevant document content, generates an evidence-based response and attaches citations to the answer.

A citation connects an answer reference such as `[S1]` to a specific document, page and supporting text excerpt.

## 2. Citation Data Structure

Each citation returned by the assistant contains:

| Field | Description |
|---|---|
| source_id | Citation identifier, such as S1 |
| document_id | ID of the source document |
| document_name | Original uploaded filename |
| page_number | Page containing the evidence |
| excerpt | Relevant extracted text |

The citation is associated with the document and client workspace from which the evidence was retrieved.

## 3. Retrieval and Citation Flow

```mermaid
flowchart TD
    A[User asks a question] --> B[Validate client access]
    B --> C[Load eligible client documents]
    C --> D[Retrieve relevant page content]
    D --> E[Assign source identifiers]
    E --> F[Send evidence to Groq]
    F --> G[Generate answer with source markers]
    G --> H[Parse citation markers]
    H --> I[Map markers to retrieved sources]
    I --> J[Return answer and citations]
    J --> K[Display source cards]
```

## 4. Source Identification

Before generating an answer, the retrieval service selects relevant document pages.

Each retrieved page is assigned a temporary source identifier:

- `[S1]` — first retrieved source
- `[S2]` — second retrieved source
- `[S3]` — third retrieved source

These identifiers are used in the model prompt and the generated answer.

They are request-level references, not permanent document identifiers.

## 5. Answer Generation

The assistant receives the user's question and retrieved evidence.

The model is instructed to:

- Answer using the supplied document evidence.
- Avoid inventing unsupported facts.
- Include source markers for factual claims.
- Clearly communicate when the available evidence is insufficient.

Example answer:

```text
The invoice grand total is Rs 4,720. [S1]
```

## 6. Citation Mapping

After generation, the backend extracts citation markers from the response.

The marker is mapped to the corresponding retrieved source.

Example:

| Answer marker | Mapped evidence |
|---|---|
| S1 | scanned_invoice_ocr_test.pdf, page 1 |
| S2 | client_invoice_02.pdf, page 2 |

The backend returns the citation metadata with the answer.

A marker that cannot be mapped to a retrieved source must not be presented as a verified citation.

## 7. API Response Example

```json
{
  "answer": "The invoice grand total is Rs 4,720. [S1]",
  "citations": [
    {
      "source_id": "S1",
      "document_id": "document-uuid",
      "document_name": "scanned_invoice_ocr_test.pdf",
      "page_number": 1,
      "excerpt": "Grand Total: 4720"
    }
  ],
  "cache_hit": false
}
```

The example illustrates the response structure; actual identifiers and excerpts depend on retrieved documents.

## 8. Frontend Presentation

The AI Assistant interface displays citations as source cards.

Each card shows:

- Source document name.
- Page number.
- Relevant evidence excerpt.
- Citation identifier.

This allows users to inspect the supporting information rather than relying only on the generated response.

## 9. OCR and Evidence Traceability

Practice Desk supports both text-based and scanned PDFs.

For scanned documents:

1. OCR extracts text from the page image.
2. Extracted text is associated with its page number.
3. Relevant text is made available to retrieval.
4. The citation refers back to the original document and page.

OCR inaccuracies may affect extracted evidence. Important uncertain values should be reviewed and corrected through the extraction review workflow.

Corrected structured values and original OCR evidence should remain distinguishable.

## 10. Tenant Isolation

Citation retrieval follows the same firm and client access restrictions as document retrieval.

The assistant must not:

- Retrieve evidence from another firm's documents.
- Use documents belonging to another client workspace.
- Return citations for inaccessible documents.
- Reuse cached citations outside their firm and client scope.

Cached responses are scoped using firm ID, client workspace ID, normalized question hash and document fingerprint.

A changed document fingerprint prevents an older cached response from being reused for the changed document set.

## 11. Known Limitations and Future Improvements

The current implementation provides page-level evidence excerpts and source cards.

Further improvements include:

- Direct navigation to the cited PDF page.
- Highlighting the exact evidence region in the document viewer.
- Field-level citations for extracted invoice values.
- Confidence indicators for OCR-derived evidence.
- Stronger validation that every factual claim has supporting evidence.
- Persistent citation records for historical conversations.

---
**Project:** Practice Desk
**Document:** Citation Mapping and Evidence Traceability
**Status:** Page-level citation mapping implemented
