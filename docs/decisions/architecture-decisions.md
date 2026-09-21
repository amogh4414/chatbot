# Architecture Decision Records (ADR) — Pulse AI

### ADR 001: Zero-Build Frontend Architecture
- **Status**: Accepted
- **Context**: Modern frontend toolchains often introduce significant bundle complexity, build latency, and dev-server configuration overhead.
- **Decision**: Deliver the Pulse UI using standard ECMAScript Modules (ESM) loaded natively by modern browsers (`<script type="module" src="/static/js/app.js">`) with vanilla CSS design tokens.
- **Consequences**: Instant load times, zero bundling steps required during deployment, and seamless hosting directly from Python FastAPI or Node Express.

---

### ADR 002: Dual-Backend Architecture (FastAPI + Express)
- **Status**: Accepted
- **Context**: Different environments may prefer Python for AI pipelines or Node.js for JavaScript ecosystem integration.
- **Decision**: Maintain Python FastAPI as the primary production engine (`backend/main.py`), and a mirrored Node.js Express server (`backend/server.js`) with identical API schemas.
- **Consequences**: Flexibility across environments with zero frontend client changes required.

---

### ADR 003: Conversational Layout (User-Right, Assistant-Left)
- **Status**: Accepted
- **Context**: Initial prototypes used centered cards that lacked conversational clarity and had excessive white container boxes.
- **Decision**: Align user messages to the right in a compact elevated container, and assistant responses to the left flowing directly into the canvas with zero card wrappers.
- **Consequences**: Immediate visual hierarchy matching developer-grade AI tools (ChatGPT, Linear, Raycast).

---

### ADR 004: Primary Inference Model Configuration
- **Status**: Accepted
- **Context**: The previously hardcoded `llama-3.3-70b-versatile` was not available across all Groq accounts/keys.
- **Decision**: Set `qwen/qwen3.8-27b` as the primary default model with dynamic model discovery and fallback options (`groq/compound`, `groq/compound-mini`, etc.).
- **Consequences**: High-reliability inference with ultra-fast generation speeds (>40 tokens/s).
