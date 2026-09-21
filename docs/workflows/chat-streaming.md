# Workflow: Chat Streaming Pipeline

This document details the end-to-end lifecycle of a conversational turn within Pulse AI.

## Flowchart

```mermaid
flowchart TD
    Start([User Submits Prompt]) --> Validate{Prompt or Files Non-Empty?}
    Validate -- No --> Stop([Abort - Empty])
    Validate -- Yes --> LockUI[Disable Send Button / Show Stop Icon]

    LockUI --> RenderUser[Render User Bubble on RIGHT]
    RenderUser --> RenderAsst[Render Assistant Flow on LEFT]
    RenderAsst --> BuildPayload[Construct JSON Payload with Memory Context]

    BuildPayload --> Dispatch[POST /api/chat/stream]
    Dispatch --> BackendRouter[FastAPI Stream Endpoint]
    BackendRouter --> FetchHistory[MemoryService.build_context_payload]
    FetchHistory --> CallGroq[Groq API Async Stream Client]

    CallGroq --> StreamLoop{More Tokens?}
    StreamLoop -- Yes --> EmitToken[Emit data: token]
    EmitToken --> ClientBuffer[Client TextDecoder & marked Parser]
    ClientBuffer --> UpdateDOM[Progressive Assistant Markdown Update]
    UpdateDOM --> StreamLoop

    StreamLoop -- No --> EmitDone[Emit data: done & metrics]
    EmitDone --> PersistMsg[Persist Assistant Message to Disk]
    PersistMsg --> FinalizeUI[Enable UI, Show Telemetry, Copy & Read Buttons]
    FinalizeUI --> End([Turn Complete])
```

## Error & Reconnection Handling

If a rate limit or network error occurs during generation:
1. GroqService catches the API exception and formats an error event: `data: {"type": "error", "error": "..."}`.
2. The frontend catches the error event (or connection break) and renders an inline error card.
3. An interactive **Retry request** button allows the user to re-attempt the request with zero data loss.
