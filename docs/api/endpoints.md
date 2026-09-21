# API Reference — Pulse AI

Base URL: `http://localhost:5000`

All endpoints return and accept JSON unless otherwise noted.

---

### 1. Health Check

#### `GET /api/health`
Returns the operational status of the Pulse AI backend and Groq integration.

**Response (200 OK)**:
```json
{
  "status": "online",
  "service": "Pulse AI Enterprise Backend",
  "timestamp": "2026-09-21T10:00:00.000Z",
  "engine": "Groq LPU Acceleration",
  "hasApiKey": true
}
```

---

### 2. Chat Configuration & Models

#### `GET /api/chat/config`
Lists configured Groq inference models, personas, and default parameter bounds.

**Response (200 OK)**:
```json
{
  "status": "success",
  "models": [
    {
      "id": "qwen/qwen3.8-27b",
      "name": "Qwen 3.8 27B",
      "speed": "Ultra-Fast",
      "contextWindow": 32768,
      "description": "High-throughput reasoning and code generation"
    }
  ],
  "personas": [
    {
      "id": "general",
      "name": "Pulse Assistant",
      "icon": "sparkles"
    },
    {
      "id": "senior-dev",
      "name": "Lead Software Architect",
      "icon": "code"
    }
  ],
  "defaults": {
    "model": "qwen/qwen3.8-27b",
    "temperature": 0.7,
    "maxTokens": 4096,
    "memoryWindow": 15
  }
}
```

---

### 3. Streaming Chat Inference

#### `POST /api/chat/stream`
Dispatches a conversational prompt to Groq and streams response tokens via Server-Sent Events.

**Request Body**:
```json
{
  "threadId": "thread_123456",
  "prompt": "Explain what a REST API is in one paragraph",
  "model": "qwen/qwen3.8-27b",
  "personaId": "general",
  "temperature": 0.7,
  "maxTokens": 4096,
  "attachedFiles": [],
  "apiKeyOverride": null
}
```

**Response**:
`Content-Type: text/event-stream`
Stream of `data: {...}` lines terminating with `data: [DONE]`.

---

### 4. File Ingestion & Parsing

#### `POST /api/files/upload`
Uploads and parses text or documents for context injection.

**Request**: `multipart/form-data` with `files` field.

**Response (200 OK)**:
```json
{
  "status": "success",
  "files": [
    {
      "id": "file_1726912345678",
      "filename": "server.py",
      "size": 1024,
      "type": "code",
      "extractedText": "... file contents ...",
      "preview": "... first 200 chars ...",
      "tokenEstimate": 250
    }
  ]
}
```

---

### 5. Thread Management

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/threads` | List all saved threads with metadata and message counts |
| `POST` | `/api/threads` | Create a new conversation thread |
| `GET` | `/api/threads/{thread_id}` | Retrieve complete message history and entities for a thread |
| `PATCH` | `/api/threads/{thread_id}` | Rename thread or toggle pin status |
| `DELETE` | `/api/threads/{thread_id}` | Delete a thread from persistent store |
| `GET` | `/api/threads/{thread_id}/export?format=markdown` | Export thread as Markdown, JSON, or Plain Text |
