# ✦ Pulse AI

### A high-speed conversational AI workspace powered by ultra-low-latency Groq LPU inference, Server-Sent Events (SSE) streaming, and Graphify-structured memory.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python: 3.10+](https://img.shields.io/badge/Python-3.10%2B-3776AB.svg?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Groq LPU](https://img.shields.io/badge/Groq-LPU_Inference-F05A28.svg)](https://groq.com/)
[![Frontend: Vanilla ESM](https://img.shields.io/badge/Frontend-ES_Modules-F7DF1E.svg?logo=javascript&logoColor=black)](frontend/)
[![Architecture: Dual--Engine](https://img.shields.io/badge/Backend-FastAPI_%2F_Express-68A063.svg?logo=node.js&logoColor=white)](backend/)

------

## Overview

**Pulse AI** is a developer-grade conversational intelligence platform engineered for speed, architectural clarity, and visual restraint. Built around Groq's high-throughput Language Processing Units (LPUs), it delivers real-time token streaming with sub-second latency, sliding conversational memory context, and multi-format document ingestion.

The interface adheres to modern developer workspace aesthetics (inspired by Linear, Raycast, and ChatGPT):
- **Conversational Hierarchy**: User messages appear on the **right** in a compact elevated card; Assistant responses stream on the **left** flowing naturally across the canvas with zero card containers.
- **Calm Atmospheric Lighting**: Deep dark neutral base (`#0b0c10`) with subtle, low-opacity ambient aura glows.
- **Integrated Command Bar**: Floating prompt capsule with embedded persona selectors, dynamic model switches, file attachments, and voice dictation.
- **Developer Tooling**: Syntax-highlighted code blocks with language badges, 1-click clipboard actions, interactive read-aloud playback, and live telemetry.

---

## Visual Preview

![Pulse AI Workspace](docs/assets/hero-baseline.png)

---

## Core Features

- ⚡ **Ultra-Fast Groq Streaming**: Direct SSE token delivery streaming at 40–400+ tokens/second.
- 🧠 **Graphify Context Memory**: Sliding-window context buffer (configurable 2–30 turns) preserving cross-turn entities and thread continuity.
- 📁 **Multi-Format Document Ingestion**: Ingest and reason over PDFs, source code files, CSVs, JSON, and text documents directly in the prompt.
- 🎭 **AI Personas**: Switch between specialized system personas (Lead Software Architect, General Assistant, Code Reviewer, Researcher, Data Analyst).
- 🔄 **Dynamic Model Selection**: Select between high-throughput Groq models (`qwen/qwen3.8-27b`, `groq/compound`, `groq/compound-mini`, `openai/gpt-oss-120b`, `allam-2-7b`).
- 🔊 **Interactive Read-Aloud**: Native text-to-speech with real-time `🔊 Read` and `⏸ Pause` playback toggle via Web Speech API.
- 💾 **Thread Persistence & Export**: Auto-persisted conversations on disk (`backend/data/threads.json`) with one-click export to Markdown (`.md`), JSON (`.json`), or Plain Text (`.txt`).
- 🛡️ **Defensive Error Recovery**: Structured inline error cards with instant, zero-data-loss retry actions.

---

## Architecture

### System Topology

```mermaid
flowchart TB
    subgraph Client ["Client Presentation Layer (Browser)"]
        UI["Pulse Workspace UI"]
        ChatEngine["Chat Engine & SSE Parser"]
        Voice["Voice Engine (STT / TTS)"]
        Modals["Settings & Persona Modals"]
    end

    subgraph Backend ["Backend Orchestrator (FastAPI / Express)"]
        APIRouter["API Router (/api/*)"]
        GroqSvc["Groq Service (LPU Streamer)"]
        MemSvc["Memory Service (Sliding Window & Entities)"]
        ParserSvc["File Parser Engine"]
        DiskStore[("Thread Store (threads.json)")]
    end

    subgraph Hardware ["Inference Hardware"]
        GroqCloud["Groq Cloud LPU Infrastructure"]
    end

    UI --> ChatEngine
    ChatEngine -->|POST /api/chat/stream| APIRouter
    UI -->|POST /api/files/upload| APIRouter
    UI -->|Thread CRUD| APIRouter

    APIRouter --> GroqSvc
    APIRouter --> MemSvc
    APIRouter --> ParserSvc

    MemSvc <--> DiskStore
    GroqSvc -->|Async HTTPS Stream| GroqCloud
    GroqCloud -->|Token Stream| GroqSvc
    GroqSvc -->|SSE data: token deltas| ChatEngine
    ChatEngine -->|Live Markdown & Code Render| UI
```

---

## Request Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Pulse UI (chat.js)
    participant Server as Backend (/api/chat/stream)
    participant Memory as MemoryService
    participant Groq as Groq LPU API

    User->>Browser: Enters prompt & presses Enter (or clicks ↑)
    Browser->>Browser: Render User Message (RIGHT)
    Browser->>Browser: Render Assistant Shell (LEFT)
    Browser->>Server: POST /api/chat/stream
    Server->>Memory: Load thread history & sliding context window
    Memory-->>Server: Formatted context messages
    Server->>Groq: Dispatch streaming request (Groq SDK)

    loop Token Streaming
        Groq-->>Server: Token delta
        Server-->>Browser: data: {"type": "token", "delta": "..."}\n\n
        Browser->>Browser: Update markdown & highlight code blocks
    end

    Groq-->>Server: Stream complete
    Server->>Memory: Persist assistant message to threads.json
    Server-->>Browser: data: {"type": "done", "metrics": {...}}\n\ndata: [DONE]\n\n
    Browser->>Browser: Display telemetry & enable Copy / Read actions
```

---

## Memory Architecture

Conversational memory is modeled as a sliding semantic graph:

```mermaid
graph TD
    subgraph DialogScope ["Thread Conversation Scope"]
        U1["User Turn 1"]
        A1["Assistant Turn 1"]
        U2["User Turn 2"]
        A2["Assistant Turn 2"]
        Files["File Attachment Context"]
    end

    subgraph SemanticAnalysis ["Semantic Extraction"]
        Entities["Named Entities (Users, Systems, Frameworks)"]
        Topics["Topic Identifiers"]
    end

    subgraph ContextBuilder ["Context Sliding Window"]
        Window["Last N Turns (Default: 15)"]
        SystemPrompt["Active System Persona"]
        Payload["Model Context Payload"]
    end

    U1 --> SemanticAnalysis
    A1 --> SemanticAnalysis
    U2 --> SemanticAnalysis
    Files --> ContextBuilder

    Window --> Payload
    SystemPrompt --> Payload
    Payload --> Groq["Groq Cloud Inference"]
```

---

## Feature Matrix

| Capability | Status | Implementation Details |
|---|:---:|---|
| **Groq LPU Streaming** | ✅ | Server-Sent Events (SSE) via `groq` SDK |
| **Multi-Model Switching** | ✅ | Dynamic switching via UI dropdown & API config |
| **Thread Persistence** | ✅ | Auto-saved to `backend/data/threads.json` |
| **Sliding Memory Window** | ✅ | Configurable sliding context buffer (2–30 turns) |
| **Entity Context** | ✅ | Entity extraction & multi-turn memory retention |
| **PDF Ingestion** | ✅ | Binary text extractor & prompt chunking |
| **Code Ingestion** | ✅ | `.py`, `.js`, `.ts`, `.html`, `.css`, `.json`, `.csv`, `.md` |
| **Developer Code Blocks** | ✅ | Monospace styling, language labels, 1-click copy |
| **Markdown Rendering** | ✅ | Headings, lists, blockquotes, tables, inline code |
| **Read Aloud (TTS)** | ✅ | Interactive `🔊 Read` / `⏸ Pause` toggle via Web Speech |
| **Voice Dictation (STT)** | ✅ | Speech-to-text transcription via `webkitSpeechRecognition` |
| **Live Telemetry** | ✅ | Real-time tok/s, duration, TTFT, token count |
| **Conversation Export** | ✅ | Export to Markdown (`.md`), JSON (`.json`), Text (`.txt`) |
| **Dual Backend Support** | ✅ | Python FastAPI (primary) + Node.js Express (reference) |
| **Zero-Build Frontend** | ✅ | Native ES Modules, responsive across mobile & desktop |

---

## Technology Stack

### Frontend
- **Runtime**: Native ES Modules (ESM)
- **Styling**: Vanilla CSS with CSS Custom Properties and glassmorphic design tokens
- **Markdown & Code**: `marked.js` + `highlight.js` (GitHub Dark theme)
- **Icons**: `Lucide Icons`
- **Audio**: Web Speech API (`SpeechSynthesis` & `webkitSpeechRecognition`)

### Backend (Primary)
- **Framework**: Python 3.10+ with `FastAPI` & `Uvicorn`
- **AI SDK**: `groq` Python SDK
- **Data Validation**: `Pydantic v2`
- **Environment**: `python-dotenv`

### Backend (Node.js Alternative)
- **Framework**: `Express 4.21` (ESM)
- **AI SDK**: `groq-sdk`
- **File Handling**: `multer`, `pdf-parse`

---

## Repository Structure

```text
chatbot/
├── README.md                           # Master technical documentation (this file)
├── LICENSE                             # MIT Open-Source License
├── .gitignore                          # Production-grade Git ignore rules
├── .env.example                        # Root environment configuration template
├── package.json                        # Root npm script orchestrator
├── requirements.txt                    # Root Python dependencies
│
├── frontend/                           # Presentation Layer (Native ESM)
│   ├── index.html                      # Semantic HTML5 application shell
│   ├── css/
│   │   └── style.css                   # Design tokens, themes, layouts, code styles
│   └── js/
│       ├── app.js                      # Application bootstrap & lifecycle
│       ├── chat.js                     # Chat streaming, markdown, actions & telemetry
│       ├── api.js                      # Centralized API fetch wrapper
│       ├── sidebar.js                  # Thread management & search filter
│       ├── modals.js                   # Settings, persona, & export dialogs
│       ├── files.js                    # Drag-and-drop file upload handler
│       └── voice.js                    # Speech STT / TTS engine
│
├── backend/                            # Application Core
│   ├── main.py                         # Production FastAPI application & static server
│   ├── config.py                       # Settings & environment validation
│   ├── requirements.txt                # Python backend dependencies
│   ├── server.js                       # Node.js Express alternative backend
│   ├── package.json                    # Node.js dependencies
│   ├── .env.example                    # Backend environment template
│   ├── controllers/                    # Node.js controllers
│   ├── routes/                         # Node.js routes
│   ├── services/                       # Core service implementations
│   │   ├── groq_service.py             # Groq LPU inference service (Python)
│   │   ├── memory_service.py           # Context & sliding memory service (Python)
│   │   ├── file_parser.py              # File ingestion & text extractor (Python)
│   │   ├── groqService.js              # Groq service (Node.js)
│   │   ├── memoryService.js            # Memory service (Node.js)
│   │   └── fileParserService.js        # File parser service (Node.js)
│   ├── config/                         # Node.js configuration
│   ├── utils/                          # Error boundaries & loggers
│   └── data/                           # Data storage
│       └── threads.json                # Local thread store
│
├── tests/                              # Automated Test Suites
│   ├── test_all_requirements.py        # 5-stage specification test suite
│   ├── integration/                    # Integration verification
│   │   └── test_server_live.py         # 8-stage live API & frontend test suite
│   └── backend/                        # Unit test files
│
└── docs/                               # Detailed Architecture & Technical Docs
    ├── architecture/
    │   ├── system-overview.md          # Full system topology
    │   ├── frontend.md                 # Frontend component design
    │   ├── backend.md                  # Backend service decomposition
    │   └── streaming.md                # SSE protocol specification
    ├── api/
    │   └── endpoints.md                # Comprehensive API reference
    ├── memory/
    │   └── graph-memory.md             # Semantic sliding-window memory
    ├── workflows/
    │   ├── chat-streaming.md           # Chat turn lifecycle
    │   └── file-ingestion.md           # Document ingestion pipeline
    ├── decisions/
    │   └── architecture-decisions.md   # Architecture Decision Records (ADRs)
    └── assets/
        └── hero-baseline.png           # Visual UI baseline screenshot
```

---

## Installation & Setup

### 1. Clone Repository
```bash
git clone https://github.com/amogh4414/chatbot.git
cd chatbot
```

### 2. Configure Environment
```bash
cp .env.example .env
```
Edit `.env` and insert your free Groq API key:
```env
PORT=5000
GROQ_API_KEY=your_groq_api_key_here
DEFAULT_MODEL=qwen/qwen3.8-27b
MEMORY_WINDOW_SIZE=15
```
*(Get a free API key at [console.groq.com/keys](https://console.groq.com/keys))*

### 3. Install Dependencies & Run

#### Option A: Python FastAPI (Recommended)
```bash
pip install -r requirements.txt
python backend/main.py
```

#### Option B: Node.js Express
```bash
cd backend
npm install
npm start
```

### 4. Open Application
Navigate to `http://localhost:5000` in your web browser.

---

## Environment Variables

| Variable | Required | Default | Description |
|---|:---:|:---:|---|
| `PORT` | No | `5000` | Port for the backend application server |
| `GROQ_API_KEY` | **Yes** | — | Groq Cloud API authorization key |
| `DEFAULT_MODEL` | No | `qwen/qwen3.8-27b` | Primary inference model |
| `MEMORY_WINDOW_SIZE` | No | `15` | Number of dialog turns retained in sliding memory |
| `TEMPERATURE` | No | `0.70` | Generation creativity parameter (0.0 to 1.0) |
| `MAX_TOKENS` | No | `4096` | Maximum token limit per completion |

---

## API Reference Summary

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check & engine status |
| `GET` | `/api/chat/config` | Model list, personas, and default parameter bounds |
| `POST` | `/api/chat/stream` | Server-Sent Events (SSE) AI streaming response |
| `POST` | `/api/files/upload` | Ingest and extract text from attached files |
| `GET` | `/api/threads` | List all saved conversational threads |
| `POST` | `/api/threads` | Create a new conversation thread |
| `GET` | `/api/threads/:id` | Retrieve messages and context for a thread |
| `PATCH` | `/api/threads/:id` | Update thread title or pin state |
| `DELETE` | `/api/threads/:id` | Delete a thread permanently |
| `GET` | `/api/threads/:id/export` | Export thread as Markdown, JSON, or Plain Text |

*For complete request/response schemas, refer to [docs/api/endpoints.md](docs/api/endpoints.md).*

---

## Automated Verification & Testing

Pulse AI includes end-to-end test suites verifying backend endpoints, streaming tokens, multi-turn memory, file extraction, and disk persistence.

### Run Specification Suite
```bash
python tests/test_all_requirements.py
```
**Coverage**:
- **Test 1**: Input `hi` and verify streaming token delivery.
- **Test 2**: Complex query verification with technical accuracy.
- **Test 3**: Multi-turn dialogue context retention (e.g., remembering user name across distinct requests).
- **Test 4**: Disk persistence in `backend/data/threads.json`.
- **Test 5**: Dynamic model switching (`groq/compound-mini`).

### Run Live Integration Suite
```bash
python tests/integration/test_server_live.py
```
**Coverage**:
- Static HTML/CSS/JS asset delivery
- `/api/health` connectivity
- `/api/chat/config` schema validation
- SSE token streaming
- Multi-file multipart ingestion
- Thread CRUD & Markdown export

---

## Design Philosophy

Pulse AI was designed to eliminate common artificial intelligence chatbot visual noise:
1. **Restrained Atmosphere**: Replaced loud, high-saturation gradients with calm dark neutral foundations (`#0b0c10`) and subtle ambient glows.
2. **Conversation Focus**: User thoughts reside on the right in compact surfaces; AI responses occupy the full stage without arbitrary white card borders.
3. **Quiet Telemetry**: Performance metrics (speed, latency, token count) inform without competing with the content.
4. **Native Micro-Interactions**: Smooth state transitions on copy (`Copied ✓`), audio (`🔊 Read` ↔ `⏸ Pause`), and stream generation (`↑` ↔ `■ Stop`).

---

## Security & Secrets

- **Zero Hardcoded Secrets**: The repository contains zero API keys, credentials, or private tokens.
- **Git Ignore Protection**: `.env`, `.env.*`, and machine-specific configuration files are strictly ignored.
- **Client-Side Key Override**: Users can optionally supply their own Groq API key in the browser Settings modal; it is saved strictly in `localStorage` and sent via encrypted request payload.

---

## Roadmap

- [ ] Advanced semantic vector search & embeddings for large document repositories.
- [ ] Tool calling & function execution capabilities.
- [ ] Multi-turn code execution sandbox.
- [ ] Export directly to Notion & GitHub Gist.

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
