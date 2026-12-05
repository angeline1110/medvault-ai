
from pathlib import Path

import pymupdf


MAX_PDF_PAGES = 50
MAX_IMAGE_PAGES = 10
MAX_RENDER_PIXELS = 4_000_000


def open_pdf(path: Path):

    if not path.is_file():
        raise FileNotFoundError("PDF file not found")

    if path.suffix.lower() != ".pdf":
        raise ValueError("Only PDF files are supported")

    document = pymupdf.open(path)

    if document.needs_pass:
        document.close()
        raise ValueError(
            "Password-protected PDFs are not supported"
        )

    if len(document) == 0:
        document.close()
        raise ValueError("PDF contains no pages")

    if len(document) > MAX_PDF_PAGES:
        document.close()
        raise ValueError(
            "PDF must contain at most 50 pages"
        )

    return document


# Extract text from regular PDF documents

def extract_pdf_text(file_path: str) -> dict:

    path = Path(file_path)

    extracted_pages = []

    with open_pdf(path) as document:

        total_pages = len(document)

        for page_number, page in enumerate(
            document, start=1
        ):

            text = page.get_text(sort=True).strip()

            if text:
                extracted_pages.append(
                    f"Page {page_number}:\n{text}"
                )

    extracted_text = "\n\n".join(extracted_pages)

    if not extracted_text.strip():
        raise ValueError(
            "No readable text found in the PDF"
        )

    return {
        "total_pages": total_pages,
        "character_count": len(extracted_text),
        "extracted_text": extracted_text,
    }


# Prepare PDF for multimodal AI analysis

def prepare_pdf_content(file_path: str) -> list:

    path = Path(file_path)

    content = []
    image_pages = 0
    character_count = 0

    with open_pdf(path) as document:

        for page_number, page in enumerate(
            document, start=1
        ):

            text = page.get_text(sort=True).strip()

            has_images = bool(
                page.get_images(full=True)
            )

            # Regular text-based page
            if len(text) >= 100 and not has_images:

                character_count += len(text)

                if character_count > 30000:
                    raise ValueError(
                        "Report text is too long"
                    )

                content.append({
                    "type": "text",
                    "text": f"Page {page_number}:\n{text}",
                })

            # Scanned or image-based page
            else:

                image_pages += 1

                if image_pages > MAX_IMAGE_PAGES:
                    raise ValueError(
                        "A report can contain at most "
                        "10 image-based pages for AI analysis"
                    )

                page_area = (
                    page.rect.width *
                    page.rect.height
                )

                if page_area <= 0:
                    raise ValueError(
                        "Invalid PDF page dimensions"
                    )

                scale = min(
                    2.0,
                    (MAX_RENDER_PIXELS / page_area) ** 0.5,
                )

                pixmap = page.get_pixmap(
                    matrix=pymupdf.Matrix(scale, scale),
                    colorspace=pymupdf.csRGB,
                    alpha=False,
                )

                content.append({
                    "type": "text",
                    "text": f"Page {page_number}:",
                })

                content.append({
                    "type": "image",
                    "data": pixmap.tobytes(
                        "jpeg",
                        jpg_quality=85,
                    ),
                    "mime_type": "image/jpeg",
                })

    if not content:
        raise ValueError(
            "No readable document content found"
        )

    return content
