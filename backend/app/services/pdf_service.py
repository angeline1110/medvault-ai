
from pathlib import Path

import pymupdf


def extract_pdf_text(file_path: str) -> dict:

    path = Path(file_path)

    if not path.is_file():
        raise FileNotFoundError("PDF file not found")

    if path.suffix.lower() != ".pdf":
        raise ValueError("Only PDF files are supported")

    extracted_pages = []

    with pymupdf.open(path) as document:

        if document.needs_pass:
            raise ValueError(
                "Password-protected PDFs are not supported"
            )

        if len(document) > 50:
            raise ValueError(
                "PDF must contain at most 50 pages"
            )

        total_pages = len(document)

        for page_number, page in enumerate(document, start=1):

            text = page.get_text(sort=True).strip()

            if text:
                extracted_pages.append(
                    f"Page {page_number}:\n{text}"
                )

    extracted_text = "\n\n".join(extracted_pages)

    if not extracted_text.strip():
        raise ValueError(
            "No readable text found. "
            "Scanned PDFs require OCR."
        )

    return {
        "total_pages": total_pages,
        "character_count": len(extracted_text),
        "extracted_text": extracted_text,
    }
