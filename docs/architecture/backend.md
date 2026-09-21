# Backend Architecture — Pulse AI

Pulse AI provides a dual-backend architecture:
1. **Primary Production Server**: Python FastAPI (`backend/main.py`)
2. **Node.js Reference Server**: Express.js (`backend/server.js`)

Both implementations share identical route contracts and data formats.

## Service Decomposition

```mermaid
graph TD
    subgraph FastAPI_App ["FastAPI Application (backend/main.py)"]
        Routes["API Endpoints (/api/*)"]
        Static["Static Asset Mount (/static)"]
    end

    subgraph Core_Services ["Core Services (backend/services/)"]
        GroqSvc["groq_service.py (Groq SDK client)"]
        MemSvc["memory_service.py (Context & Graph Memory)"]
        FileParser["file_parser.py (Multi-format Text Extractor)"]
    end

    subgraph Data_Layer ["Data Layer"]
        ThreadsStore[("backend/data/threads.json")]
    end

    Routes --> GroqSvc
    Routes --> MemSvc
    Routes --> FileParser
    MemSvc <--> ThreadsStore
```

## Backend Services

### 1. `GroqService` (`backend/services/groq_service.py`)
- Manages authenticated streaming sessions with Groq Cloud LPU hardware.
- Performs model validation and fallback handling.
- Emits standardized SSE events: `token`, `done`, and `error`.
- Computes real-time inference telemetry:
  $$\text{tokens/sec} = \frac{\text{total tokens}}{\text{duration in seconds}}$$

### 2. `MemoryService` (`backend/services/memory_service.py`)
- Maintains thread metadata, message lists, and semantic tags (`entities`, `topics`).
- Constructs context payloads using a configurable sliding dialogue window (default: 15 turns).
- Automates thread persistence to disk in `backend/data/threads.json`.

### 3. `FileParser` (`backend/services/file_parser.py`)
- Validates MIME types and file extensions.
- Extracts plain text from PDFs, source code files, CSV, JSON, and text documents.
- Injects formatted file context directly into model prompts:
  ```text
  [ATTACHED FILE: filename (Type)]
  --- Content ---
  ...
  --- End of File ---
  ```
