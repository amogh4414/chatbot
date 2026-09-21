# Frontend Architecture — Pulse AI

The Pulse AI frontend is built with vanilla ECMAScript Modules (ESM) and CSS Custom Properties. It avoids heavy framework overhead while achieving desktop-class responsiveness and interaction quality.

## Component Hierarchy & Ownership

```text
frontend/
├── index.html          # Semantic HTML5 layout, modals, SVG icon integration
├── css/
│   └── style.css       # Design tokens, themes (Lovable, Dark, Cosmic), responsive layout
└── js/
    ├── app.js          # Main entrypoint, module initialization, theme orchestration
    ├── chat.js         # Message rendering, SSE stream consumer, markdown parser
    ├── api.js          # Centralized fetch wrapper for backend endpoints
    ├── sidebar.js      # Thread list, search filter, rename/pin/delete actions
    ├── modals.js       # Settings modal, persona picker, export dialog
    ├── files.js        # File drag-and-drop, upload previews, attached file pills
    └── voice.js        # Speech-to-Text (STT) and Text-to-Speech (TTS) engine
```

## Conversational Layout Standards

1. **User Message (Right)**:
   - Aligned to the right (`align-self: flex-end; margin-left: auto; max-width: 76%`).
   - Compact elevated dark surface (`#1e2029`), modest border radius (`16px 16px 4px 16px`).
   - Right-aligned metadata (`You · 14:53`).
2. **Assistant Message (Left)**:
   - Aligned to the left (`align-self: flex-start; max-width: 100%`).
   - Transparent background flowing directly into the workspace canvas.
   - Branding: `✦ Pulse · [timestamp]`.
   - Native micro-actions: Copy button (`Copy` → `Copied ✓`), Read-aloud button (`🔊 Read` ↔ `⏸ Pause`), and quiet telemetry (`Qwen 3.8 27B · 40 tok/s · 0.3s · 12 tokens`).

## State Management

State is managed through specialized module singletons:
- `ChatEngine`: Current streaming state, active abort controller, scroll synchronization.
- `SidebarManager`: Loaded threads cache, active thread ID, search query filtering.
- `ModalManager`: Persistent client settings (`model`, `personaId`, `temperature`, `memoryWindow`, `apiKey`) stored in `localStorage`.
- `FileHandler`: Active file attachment list.
