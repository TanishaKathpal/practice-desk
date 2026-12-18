# EV-02 — OCR and Page-Level Traceability

## 1. Objective

Verify that Practice Desk can process scanned PDF documents using OCR and preserve page-level references for extracted information.

## 2. Test Input

| Attribute | Value |
|---|---|
| Document | scanned_invoice_ocr_test.pdf |
| Document type | Scanned invoice PDF |
| Pages | 1 |
| Processing method | OCR-based text extraction |
| OCR engine | Tesseract |

## 3. Test Procedure

1. Log in to Practice Desk.
2. Open the relevant client workspace.
3. Upload `scanned_invoice_ocr_test.pdf`.
4. Wait for the background processing job to complete.
5. Open the extracted document details.
6. Inspect the extracted text and structured invoice fields.
7. Verify that the extracted evidence retains its original page number.
8. Compare extracted values against the original PDF.

## 4. Expected Results

- The scanned PDF should be accepted.
- OCR should extract readable text from the scanned page.
- Extracted invoice fields should be available for review.
- Page-level evidence should identify the original page.
- OCR uncertainties should be available for human review.
- The original document should remain available as source evidence.

## 5. Observed Results

The scanned invoice was processed using the OCR extraction pipeline.

The extracted information included:

| Field | Observed value |
|---|---|
| Vendor | North Star Office Supplies |
| Invoice number | NS-2048 |
| Invoice date | 12/12/2026 |
| GSTIN (OCR output) | O6AABCN4821K1Z5 |
| Subtotal | Rs 4,000 |
| GST amount | Rs 720 |
| Grand total | Rs 4,720 |

The extracted line items were:

| Item | Quantity | Rate | Amount |
|---|---:|---:|---:|
| A4 Copier Paper (ream) | 10 | Rs 280 | Rs 2,800 |
| Blue Ball Pens (box) | 5 | Rs 120 | Rs 600 |

The GSTIN contained an OCR ambiguity (`O` versus `0`) and was flagged for review.

## 6. Expected vs Observed

| Check | Expected | Observed |
|---|---|---|
| Scanned PDF processing | Successful | Processed |
| Vendor extraction | Correct vendor | North Star Office Supplies |
| Invoice number | NS-2048 | NS-2048 |
| Invoice date | Correct date | 12/12/2026 |
| Line-item extraction | Item details available | Two items extracted |
| Total extraction | Rs 4,720 | Rs 4,720 |
| OCR uncertainty | Review required | GSTIN flagged |
| Page traceability | Original page reference | Page-level evidence supported |

## 7. Evaluation Status

**Extraction:** Successfully processed in the local prototype.

**OCR review:** GSTIN ambiguity identified for human verification.

**Traceability:** Page-level evidence is supported by the extraction and citation architecture. Attach a screenshot or API response demonstrating the page reference before marking this check fully verified.

## 8. Evidence to Attach

- Screenshot of the uploaded document.
- Screenshot of extracted invoice fields.
- Screenshot of the extraction review screen.
- API response containing page-level extracted evidence.
- Original scanned invoice for comparison.

## 9. Limitations

- OCR accuracy depends on scan quality and text clarity.
- Similar-looking characters may be misrecognized.
- Page-level traceability does not currently guarantee exact bounding-box highlighting.
- Human review remains necessary for uncertain financial identifiers.

---
**Project:** Practice Desk
**Evaluation ID:** EV-02
**Area:** OCR and Page-Level Traceability
