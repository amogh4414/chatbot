# Graph-Structured Sliding Memory — Pulse AI

Pulse AI integrates conversational memory modeled after Graphify semantic node representations and sliding-window context buffers.

## Memory Topology

```mermaid
graph TD
    subgraph Conversation ["Thread Scope (ThreadID)"]
        UserMsg["User Message Node"]
        AsstMsg["Assistant Message Node"]
        FilesNode["Document Attachment Nodes"]
    end

    subgraph Semantic_Graph ["Semantic Extraction"]
        Entities["Named Entities (Persons, Libraries, Technologies)"]
        Topics["Discussion Topics"]
    end

    subgraph Window_Buffer ["Sliding Context Window"]
        RecentTurns["Last N Turns (Default: 15)"]
        SystemPersona["System Persona Prompt"]
    end

    UserMsg --> Semantic_Graph
    AsstMsg --> Semantic_Graph
    FilesNode --> Semantic_Graph

    UserMsg --> RecentTurns
    AsstMsg --> RecentTurns
    RecentTurns --> FinalPayload["Formatted Context Payload"]
    SystemPersona --> FinalPayload
    FinalPayload --> GroqAPI["Groq LPU Inference"]
```

## How It Works

1. **Turn Ingestion**: When a user submits a prompt, `MemoryService` stores the turn in the active thread record with a unique timestamp and message ID.
2. **Entity & Topic Detection**: The service analyzes conversational turns to detect key concepts (such as user names, technical frameworks, or domain entities) and associates them with the thread metadata.
3. **Sliding Context Window**: When formatting the context array for Groq, only the most recent $N$ turns (where $N \in [2, 30]$, default 15) are passed to prevent token overflow and ensure low-latency inference.
4. **Thread Serialization**: Every update is immediately committed to disk (`backend/data/threads.json`), allowing conversations to survive server restarts.
