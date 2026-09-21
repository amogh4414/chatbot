# System Overview — Pulse AI

Pulse AI is an enterprise-grade, high-velocity conversational AI workspace designed for instant streaming inference, graph-structured conversational memory, and multi-format document ingestion.

## Architecture Topology

```mermaid
flowchart TB
    subgraph Client ["Client Layer (Browser)"]
        UI["Pulse UI (ES Modules + Vanilla CSS)"]
        ChatEngine["ChatEngine & SSE Parser"]
        VoiceEngine["VoiceEngine (Web Speech API)"]
        ModalManager["Modal & Settings Manager"]
    end

    subgraph Server ["Backend Layer (FastAPI / Express)"]
        Router["HTTP & SSE Router"]
        GroqService["Groq Inference Service (LPU)"]
        MemoryService["Graphify Memory & Sliding Window Buffer"]
        FileParser["File Ingestion Engine"]
        Storage[("Thread Store (threads.json)")]
    end

    subgraph External ["External AI Inference"]
        GroqAPI["Groq Cloud API (LPU Hardware)"]
    end

    UI --> ChatEngine
    ChatEngine -->|POST /api/chat/stream| Router
    UI -->|POST /api/files/upload| Router
    UI -->|GET / PATCH / DELETE /api/threads| Router

    Router --> GroqService
    Router --> MemoryService
    Router --> FileParser

    MemoryService <--> Storage
    GroqService -->|Direct HTTPS SSE| GroqAPI
    GroqAPI -->|Token Chunks| GroqService
    GroqService -->|SSE stream: data: {...}| ChatEngine
    ChatEngine -->|Progressive Markdown Render| UI
```

## Core Subsystems

### 1. Presentation & Interaction Layer (`frontend/`)
- Zero-build ES Modules architecture (`app.js`, `chat.js`, `api.js`, `sidebar.js`, `modals.js`, `files.js`, `voice.js`).
- Design System: Dark atmospheric canvas (`#0b0c10`), subtle aura blobs, floating command bar, developer-grade code blocks, and conversation flow (User on right, Assistant on left).

### 2. Orchestration & API Layer (`backend/main.py`)
- Python FastAPI application serving API routes and static frontend assets.
- Server-Sent Events (SSE) streaming endpoint `/api/chat/stream`.
- Thread lifecycle and export APIs (Markdown, JSON, Plain text).

### 3. High-Speed Inference Engine (`backend/services/groq_service.py`)
- Direct integration with Groq Cloud LPU acceleration.
- Supported models: `qwen/qwen3.8-27b`, `groq/compound`, `groq/compound-mini`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `allam-2-7b`.
- Real-time token telemetry: tokens per second, duration (ms), time-to-first-token (TTFT), and token count.

### 4. Graph-Structured Memory Engine (`backend/services/memory_service.py`)
- Entity and topic extraction from multi-turn dialogues.
- Sliding context window (configurable 2–30 turns, default 15).
- Thread persistence to local storage (`backend/data/threads.json`).

### 5. Multi-Format Document Ingestion (`backend/services/file_parser.py`)
- Text extraction for PDFs, code files (`.py`, `.js`, `.ts`, `.html`, `.css`, etc.), markdown, plain text, CSV, JSON, and images.
