import io
import base64
from pypdf import PdfReader

async def parse_file_bytes(filename: str, content_type: str, file_bytes: bytes) -> dict:
    file_ext = filename.split(".")[-1].lower() if "." in filename else ""
    size = len(file_bytes)
    
    extracted_text = ""
    is_image = False
    preview = ""

    try:
        if content_type == "application/pdf" or file_ext == "pdf":
            reader = PdfReader(io.BytesIO(file_bytes))
            pages_text = []
            for i, page in enumerate(reader.pages):
                text = page.extract_text() or ""
                if text.strip():
                    pages_text.append(f"--- Page {i+1} ---\n{text}")
            extracted_text = "\n\n".join(pages_text)
            preview = extracted_text[:300] + ("..." if len(extracted_text) > 300 else "")

        elif content_type.startswith("image/"):
            is_image = True
            b64 = base64.b64encode(file_bytes).decode("utf-8")
            preview = f"data:{content_type};base64,{b64}"
            extracted_text = f"[Attached Image: {filename}, size: {size} bytes]"

        else:
            # Plain text, code, CSV, JSON, Markdown, etc.
            try:
                extracted_text = file_bytes.decode("utf-8")
            except UnicodeDecodeError:
                extracted_text = file_bytes.decode("latin-1", errors="ignore")
            preview = extracted_text[:300] + ("..." if len(extracted_text) > 300 else "")

        # Truncate overly long files to fit context limit gracefully
        clean_text = extracted_text.strip()
        if len(clean_text) > 50000:
            clean_text = clean_text[:50000] + "\n\n... [Content truncated for context window limits]"

        return {
            "filename": filename,
            "type": content_type,
            "size": size,
            "extension": file_ext,
            "isImage": is_image,
            "preview": preview,
            "extractedText": clean_text,
            "charCount": len(clean_text)
        }

    except Exception as e:
        return {
            "filename": filename,
            "type": content_type,
            "size": size,
            "extension": file_ext,
            "isImage": False,
            "preview": f"Error parsing: {str(e)}",
            "extractedText": f"[Error parsing {filename}: {str(e)}]",
            "charCount": 0
        }
