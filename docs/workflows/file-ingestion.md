# Workflow: Document & Code Ingestion

Pulse AI enables users to attach documents and code snippets to augment their prompts with technical context.

## Supported Formats

| Format | Extensions | Parser Method |
|---|---|---|
| **PDF Documents** | `.pdf` | `pypdf` / binary text extractor |
| **Source Code** | `.py`, `.js`, `.ts`, `.html`, `.css`, `.json`, `.csv`, `.md` | Direct UTF-8 decoding |
| **Plain Text** | `.txt`, `.log` | Plain text reader |
| **Images** | `.png`, `.jpg`, `.jpeg`, `.webp` | Metadata extraction & base64 reference |

## Ingestion Architecture

```mermaid
sequenceDiagram
    actor User
    participant Composer as Prompt Capsule
    participant FileAPI as /api/files/upload
    participant Parser as FileParserService
    participant Memory as Context Memory

    User->>Composer: Drops file or clicks (+) Attach
    Composer->>FileAPI: POST /api/files/upload (multipart/form-data)
    FileAPI->>Parser: parse_file_bytes(filename, content)
    Parser-->>FileAPI: Extracted text, token estimate, metadata
    FileAPI-->>Composer: 200 OK (file object with extractedText)
    Composer->>Composer: Render file pill badge in input bar

    User->>Composer: Submits prompt
    Composer->>Memory: Injects attached files into stream payload
    Memory->>Memory: Prepend file context to user prompt
```
