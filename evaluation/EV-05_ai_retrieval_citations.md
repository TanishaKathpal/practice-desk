# EV-05 — AI Retrieval and Citation Accuracy

## 1. Objective

Verify that the Practice Desk AI assistant retrieves relevant document evidence, generates grounded answers and provides citations that allow accountants to verify the information.

## 2. Test Environment

| Component | Configuration |
|---|---|
| Backend | FastAPI |
| Retrieval | Page-level keyword retrieval |
| LLM provider | Groq |
| Configured model | openai/gpt-oss-120b |
| Evidence source | Uploaded client documents |
| Citation format | Source identifiers such as [S1] |

## 3. Test Input

Use the uploaded scanned invoice:

`scanned_invoice_ocr_test.pdf`

Example questions:

1. What is the grand total of the invoice?
2. What is the invoice number?
3. What is the GST amount?
4. Which items are listed in the invoice?
5. What is the vendor name?

## 4. Test Case 1: Relevant Information Retrieval

**Input:** What is the grand total of the invoice?

**Expected:**
- The system retrieves the relevant invoice page.
- The answer identifies the grand total as Rs 4,720.
- The response includes a source reference.

**Observed:** The assistant returned Rs 4,720 with a source citation in the verified local demonstration.

## 5. Test Case 2: Invoice Field Retrieval

**Input:** What is the invoice number?

**Expected:**
- The assistant retrieves the invoice identifier.
- The answer identifies NS-2048.
- The response includes supporting document evidence.

**Observed:** Record the actual response and citation.

## 6. Test Case 3: Line-Item Retrieval

**Input:** Which items are listed in the invoice?

**Expected:**
- The assistant retrieves relevant invoice evidence.
- The response identifies the listed items.
- The answer does not introduce unsupported items.

**Expected information:**
- A4 Copier Paper (ream)
- Blue Ball Pens (box)

**Observed:** Record the actual response.

## 7. Test Case 4: Citation Mapping

**Input:** Ask a question about the invoice total.

**Expected:**
- The model generates a source marker such as `[S1]`.
- The backend maps the marker to the retrieved source.
- Citation metadata includes document name, page number and excerpt.
- The frontend displays a source card.

**Observed:** Source citation cards were displayed in the local assistant demonstration. Attach the API response to verify the full mapping.

## 8. Test Case 5: Unsupported Question

**Input:** Ask for information that is not present in the uploaded invoice.

Example:

"What is the supplier's bank account number?"

**Expected:**
- The assistant should not invent a bank account number.
- It should indicate that the available document evidence is insufficient.
- It should not provide a fabricated citation.

**Observed:** Pending execution.

## 9. Expected vs Observed Summary

| Test | Expected Result | Observed Result |
|---|---|---|
| Grand total retrieval | Rs 4,720 | Verified in local demonstration |
| Invoice number retrieval | NS-2048 | Pending dedicated evidence |
| Line-item retrieval | Two listed items | Pending dedicated evidence |
| Citation mapping | Valid source reference | Source card displayed |
| Unsupported question | No fabricated answer | Pending execution |

## 10. Existing Implementation

The assistant includes:

- Client-scoped document retrieval.
- Page-level evidence extraction.
- Keyword-based relevance scoring.
- Groq-based answer generation.
- Evidence-grounded prompting.
- Citation marker parsing.
- Citation metadata mapping.
- Frontend source cards.

## 11. Evidence to Attach

- Screenshot of the assistant question.
- Screenshot of the generated answer.
- Screenshot of citation source cards.
- API response containing answer and citations.
- Test output for unsupported questions.

## 12. Limitations

- Current retrieval uses keyword overlap rather than a fully implemented semantic vector retrieval pipeline.
- Retrieval quality depends on extracted document text.
- Page-level citations do not yet provide exact bounding-box highlighting.
- Further testing is required across multiple invoice formats and larger document collections.

---
**Project:** Practice Desk
**Evaluation ID:** EV-05
**Area:** AI Retrieval and Citation Accuracy
