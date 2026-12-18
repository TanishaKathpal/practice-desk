
import os
import re
import shutil
from pathlib import Path

import pypdfium2 as pdfium
import pytesseract
from PIL import Image
from pypdf import PdfReader


# Prefer the executable configured by the deployment environment.
# Fall back to Windows' local installation when running on Windows.
TESSERACT_PATH = (
    os.getenv("TESSERACT_CMD")
    or shutil.which("tesseract")
    or r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

pytesseract.pytesseract.tesseract_cmd = TESSERACT_PATH


def extract_image(image_path: Path) -> dict:
    """Extract text from PNG/JPEG using Tesseract OCR."""
    with Image.open(image_path) as image:
        image = image.convert("RGB")
        extracted_text = pytesseract.image_to_string(
            image,
            lang="eng",
        ).strip()

    return build_extraction_result(
        [{"page": 1, "text": extracted_text}],
        "tesseract_ocr",
    )


def extract_pdf(pdf_path: Path) -> dict:
    """Extract selectable PDF text and OCR scanned pages."""
    reader = PdfReader(str(pdf_path))
    pdf_document = pdfium.PdfDocument(str(pdf_path))

    pages = []
    methods = set()

    try:
        for index, pdf_page in enumerate(reader.pages):
            page_number = index + 1
            page_text = (pdf_page.extract_text() or "").strip()

            if len(page_text) < 20:
                rendered_page = pdf_document[index].render(scale=2)
                image = rendered_page.to_pil().convert("RGB")

                try:
                    page_text = pytesseract.image_to_string(
                        image,
                        lang="eng",
                    ).strip()
                finally:
                    image.close()

                methods.add("tesseract_ocr")
            else:
                methods.add("pypdf")

            pages.append(
                {
                    "page": page_number,
                    "text": page_text,
                }
            )

    finally:
        pdf_document.close()

    if methods == {"pypdf"}:
        method = "pypdf"
    elif methods == {"tesseract_ocr"}:
        method = "tesseract_ocr"
    else:
        method = "hybrid_pypdf_ocr"

    return build_extraction_result(pages, method)


def find_field(text: str, pattern: str):
    """Find a field and retain its source evidence."""
    match = re.search(pattern, text, re.IGNORECASE | re.MULTILINE)

    if not match:
        return None

    return {
        "value": match.group(1).strip(),
        "source_page": 1,
        "source_text": match.group(0).strip(),
        "review_required": False,
    }


def extract_invoice_fields(pages: list[dict]) -> dict:
    """Extract basic invoice fields with page-level evidence."""
    full_text = "\n".join(page["text"] for page in pages)

    first_page = pages[0]["text"] if pages else ""
    lines = [line.strip() for line in first_page.splitlines() if line.strip()]

    vendor = None
    if lines:
        vendor = {
            "value": lines[0],
            "source_page": 1,
            "source_text": lines[0],
            "review_required": False,
        }

    fields = {
        "vendor": vendor,
        "invoice_number": find_field(
            full_text,
            r"Invoice\s*(?:No\.?|Number)\s*:\s*([A-Z0-9-]+)",
        ),
        "invoice_date": find_field(
            full_text,
            r"Date\s*:\s*(\d{1,2}[/-]\d{1,2}[/-]\d{4})",
        ),
        "gstin": find_field(
            full_text,
            r"GSTIN\s*:\s*([A-Z0-9]{15})",
        ),
        "subtotal": find_field(
            full_text,
            r"Subtotal\s*:\s*Rs\.?\s*([\d,]+(?:\.\d{2})?)",
        ),
        "gst_amount": find_field(
            full_text,
            r"GST\s*\(\s*\d+(?:\.\d+)?%\s*\)\s*:\s*Rs\.?\s*([\d,]+(?:\.\d{2})?)",
        ),
        "grand_total": find_field(
            full_text,
            r"Grand\s+Total\s*:\s*Rs\.?\s*([\d,]+(?:\.\d{2})?)",
        ),
    }

    if fields["gstin"]:
        fields["gstin"]["review_required"] = True

    items = []

    item_pattern = re.compile(
        r"^(.+?)\s+(\d+)\)?\s+Rs\.?\s*([\d,]+(?:\.\d{2})?)"
        r"\s+Rs\.?\s*([\d,]+(?:\.\d{2})?)$",
        re.IGNORECASE,
    )

    for page in pages:
        for line in page["text"].splitlines():
            match = item_pattern.match(line.strip())

            if match:
                items.append(
                    {
                        "description": match.group(1).strip(),
                        "quantity": int(match.group(2)),
                        "rate": match.group(3).replace(",", ""),
                        "amount": match.group(4).replace(",", ""),
                        "source_page": page["page"],
                        "source_text": line.strip(),
                        "review_required": False,
                    }
                )

    return {
        "document_type": "invoice",
        "fields": fields,
        "line_items": items,
    }


def build_extraction_result(pages: list[dict], method: str) -> dict:
    """Build raw and structured extraction results."""
    full_text = "\n\n".join(
        f"[Page {page['page']}]\n{page['text']}" for page in pages
    )

    return {
        "text": full_text,
        "pages": pages,
        "page_count": len(pages),
        "extraction_method": method,
        "structured_data": extract_invoice_fields(pages),
    }


def extract_document(file_path: Path, content_type: str) -> dict:
    """Dispatch supported documents to their extraction pipeline."""
    if content_type == "application/pdf":
        return extract_pdf(file_path)

    if content_type in {"image/png", "image/jpeg"}:
        return extract_image(file_path)

    raise ValueError(f"Unsupported document type: {content_type}")
