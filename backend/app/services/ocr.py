from pathlib import Path

import pytesseract

TESSERACT_PATH = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")

if not TESSERACT_PATH.exists():
    raise FileNotFoundError(f"Tesseract executable not found: {TESSERACT_PATH}")

pytesseract.pytesseract.tesseract_cmd = str(TESSERACT_PATH)


def verify_ocr():
    return str(pytesseract.get_tesseract_version())


if __name__ == "__main__":
    print("Tesseract version:", verify_ocr())
