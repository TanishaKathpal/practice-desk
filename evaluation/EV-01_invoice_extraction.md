# EV-01 — Invoice Extraction Accuracy

## 1. Objective

Verify that Practice Desk can extract important invoice information and line items from an uploaded PDF document.

The evaluation focuses on vendor details, invoice identifiers, dates, monetary values and extraction review.

## 2. Test Input

| Attribute | Value |
|---|---|
| Document | scanned_invoice_ocr_test.pdf |
| Document type | Scanned invoice |
| Pages | 1 |
| Processing method | PDF extraction and OCR |
| Extraction service | Practice Desk backend |

## 3. Test Procedure

1. Log in to Practice Desk.
2. Open the required client workspace.
3. Upload `scanned_invoice_ocr_test.pdf`.
4. Wait for the background processing job to complete.
5. Open the extracted document details.
6. Verify the vendor and invoice information.
7. Inspect the extracted line items.
8. Compare the extracted values with the original invoice.
9. Review any uncertain extracted fields.

## 4. Expected Results

The system should:

- Extract the vendor name.
- Identify the invoice number and date.
- Extract GSTIN and monetary values.
- Identify individual invoice line items.
- Calculate or extract subtotal, GST and grand total.
- Flag uncertain OCR values for human review.

## 5. Observed Results

The scanned invoice was successfully processed by the local extraction pipeline.

The extracted invoice information was:

| Field | Observed Value |
|---|---|
| Vendor | North Star Office Supplies |
| GSTIN (OCR output) | O6AABCN4821K1Z5 |
| Invoice Number | NS-2048 |
| Invoice Date | 12/12/2026 |
| Subtotal | Rs 4,000 |
| GST Amount | Rs 720 |
| Grand Total | Rs 4,720 |

### Extracted Line Items

| Item | Quantity | Rate | Amount |
|---|---:|---:|---:|
| A4 Copier Paper (ream) | 10 | Rs 280 | Rs 2,800 |
| Blue Ball Pens (box) | 5 | Rs 120 | Rs 600 |

## 6. Expected vs Observed

| Validation | Expected | Observed |
|---|---|---|
| Vendor extraction | Correct vendor name | North Star Office Supplies |
| Invoice number | NS-2048 | NS-2048 |
| Invoice date | 12/12/2026 | 12/12/2026 |
| Line items | Two items | Two items |
| Subtotal | Rs 4,000 | Rs 4,000 |
| GST | Rs 720 | Rs 720 |
| Grand total | Rs 4,720 | Rs 4,720 |
| GSTIN | Correct identifier | OCR ambiguity detected |

## 7. Failure and Review Notes

The OCR output contained an ambiguity in the GSTIN:

- Extracted character: `O`
- Potential intended character: `0`

The system flagged this field for human review.

This demonstrates why OCR-derived financial identifiers should not always be treated as verified values.

## 8. Evaluation Status

**Observed outcome:** Invoice extraction completed successfully for the test document.

**Review requirement:** GSTIN requires manual verification.

**Evidence requirement:** Attach the actual extraction screen or API response to demonstrate the observed output.

## 9. Evidence to Attach

- Original scanned invoice.
- Screenshot of extracted invoice details.
- Screenshot of extracted line items.
- Screenshot of the extraction review screen.
- API response containing the extracted data.

## 10. Limitations

- Extraction quality depends on document scan quality.
- OCR may confuse visually similar characters.
- This test uses one sample invoice and does not establish accuracy across all invoice formats.
- Further evaluation is required for complex tables and multi-page documents.

---
**Project:** Practice Desk
**Evaluation ID:** EV-01
**Area:** Invoice Extraction Accuracy
