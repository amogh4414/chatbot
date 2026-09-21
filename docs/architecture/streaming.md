# Server-Sent Events (SSE) Streaming Architecture

Pulse AI uses Server-Sent Events (SSE) over HTTP to deliver real-time token streams directly to the browser.

## Event Protocol Specification

The `/api/chat/stream` endpoint transmits continuous chunks formatted according to the standard SSE event format:

```text
data: {"type": "token", "delta": "Hello", "content": "Hello", "model": "qwen/qwen3.8-27b", "chunkIndex": 0}
data: {"type": "token", "delta": " world", "content": " world", "model": "qwen/qwen3.8-27b", "chunkIndex": 1}
...
data: {"type": "done", "fullText": "Hello world", "metrics": {"model": "qwen/qwen3.8-27b", "durationMs": 180, "ttftMs": 140, "tokensPerSec": 45.2, "totalTokens": 8}}
data: [DONE]
```

## SSE Event Types

| Event Type | Payload Attributes | Description |
|---|---|---|
| `token` | `delta`, `content`, `model`, `chunkIndex` | Emitted for every text delta received from Groq. |
| `done` | `fullText`, `metrics` | Emitted upon completion with complete generation metrics. |
| `error` | `error`, `code` | Emitted when Groq rate limits, auth errors, or network interruptions occur. |
| `[DONE]` | `string` | Final sentinel value terminating the SSE connection. |

## Client Stream Processing Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Pulse UI (chat.js)
    participant Server as FastAPI (/api/chat/stream)
    participant Groq as Groq LPU API

    User->>Browser: Types prompt & hits Send (Enter)
    Browser->>Browser: Append User bubble (Right aligned)
    Browser->>Browser: Append Assistant placeholder (Left aligned)
    Browser->>Server: POST /api/chat/stream (JSON payload)
    Server->>Groq: Dispatch stream request (Groq SDK)
    
    loop Token Streaming
        Groq-->>Server: Token delta chunk
        Server-->>Browser: data: {"type": "token", "delta": "..."}\n\n
        Browser->>Browser: Append token & parse markdown / code blocks
    end

    Groq-->>Server: Stream finished
    Server->>Server: Save assistant message to disk (threads.json)
    Server-->>Browser: data: {"type": "done", "metrics": {...}}\n\ndata: [DONE]\n\n
    Browser->>Browser: Finalize message, show telemetry & actions (Copy, Read)
```
