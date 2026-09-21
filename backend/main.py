import os
import json
import uvicorn
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, PlainTextResponse, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional, Any

from config import settings
from services.file_parser import parse_file_bytes
from services.memory_service import memory_service
from services.groq_service import groq_service

app = FastAPI(
    title="Pulse AI - Enterprise Groq Intelligence Backend",
    version="1.0.0",
    description="Lovable-inspired AI platform powered by Groq LPU and Graphify memory"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models
class ChatStreamRequest(BaseModel):
    threadId: Optional[str] = None
    prompt: Optional[str] = ""
    message: Optional[str] = "" # Support both prompt & message field
    model: Optional[str] = None
    personaId: Optional[str] = "general"
    persona: Optional[str] = None
    customSystemPrompt: Optional[str] = None
    temperature: Optional[float] = 0.7
    maxTokens: Optional[int] = 4096
    attachedFiles: Optional[List[dict]] = []
    apiKeyOverride: Optional[str] = None

class ThreadCreate(BaseModel):
    id: Optional[str] = None
    title: Optional[str] = "New Conversation"

class ThreadUpdate(BaseModel):
    title: str

# Health Check
@app.get("/api/health")
async def health_check():
    has_key = bool(settings.GROQ_API_KEY and settings.GROQ_API_KEY != "your_groq_api_key_here")
    return {
        "status": "online",
        "service": "Pulse AI Orchestrator",
        "engine": "Groq LPU Acceleration",
        "defaultModel": groq_service.primary_model,
        "hasApiKey": has_key
    }

# Config / Model Registry
@app.get("/api/chat/config")
async def get_config():
    models_list = groq_service.get_models_list()
    return {
        "success": True,
        "models": models_list,
        "personas": settings.DEFAULT_PERSONAS,
        "defaultModel": groq_service.primary_model,
        "memoryWindowSize": settings.MEMORY_WINDOW_SIZE,
        "hasApiKey": bool(settings.GROQ_API_KEY and settings.GROQ_API_KEY != "your_groq_api_key_here")
    }

# File Upload & Ingestion
@app.post("/api/files/upload")
async def upload_file(file: UploadFile = File(...)):
    try:
        content_bytes = await file.read()
        parsed_data = await parse_file_bytes(
            filename=file.filename,
            content_type=file.content_type or "application/octet-stream",
            file_bytes=content_bytes
        )
        return {
            "success": True,
            "file": {
                "fileId": f"file-{int(os.times().elapsed * 1000)}",
                "id": f"file-{int(os.times().elapsed * 1000)}",
                **parsed_data
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# SSE Chat Stream
@app.post("/api/chat/stream")
async def stream_chat(req: ChatStreamRequest):
    thread_id = req.threadId or f"thread_{int(os.times().elapsed * 1000)}"
    model = req.model or groq_service.primary_model
    user_prompt = (req.prompt or req.message or "").strip()
    
    if not user_prompt and not req.attachedFiles:
        raise HTTPException(status_code=400, detail="Prompt or attached file required")

    # Determine system prompt
    system_prompt = req.customSystemPrompt
    if not system_prompt:
        persona_target = req.personaId or req.persona or "general"
        matched = next((p for p in settings.DEFAULT_PERSONAS if p["id"] == persona_target), settings.DEFAULT_PERSONAS[0])
        system_prompt = matched["prompt"]

    # 1. Record User Message in Graphify Memory
    memory_service.add_message(thread_id, {
        "role": "user",
        "content": user_prompt,
        "files": req.attachedFiles or []
    })

    # 2. Build Context Payload with sliding window memory
    context_payload = memory_service.build_context_payload(
        thread_id=thread_id,
        system_prompt=system_prompt,
        attached_files=req.attachedFiles or [],
        user_prompt=user_prompt
    )

    # 3. Stream from Groq Service
    async def sse_generator():
        async for chunk in groq_service.stream_chat(
            messages=context_payload,
            model=model,
            temperature=req.temperature or 0.7,
            max_tokens=req.maxTokens or 4096,
            api_key_override=req.apiKeyOverride
        ):
            # If done chunk, also save assistant message node
            if chunk.startswith("data: {") and '"type": "done"' in chunk:
                try:
                    json_str = chunk.replace("data: ", "").strip()
                    done_data = json.loads(json_str)
                    memory_service.add_message(thread_id, {
                        "role": "assistant",
                        "content": done_data.get("fullText", ""),
                        "metadata": done_data.get("metrics", {})
                    })
                except Exception as e:
                    print(f"[WARN] Error saving assistant response to memory: {e}")

            yield chunk

    return StreamingResponse(
        sse_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

# Threads CRUD
@app.get("/api/threads")
async def list_threads():
    return {"success": True, "threads": memory_service.get_all_threads()}

@app.post("/api/threads")
async def create_thread_endpoint(data: Optional[ThreadCreate] = None):
    t_id = data.id if data else None
    title = data.title if data else "New Conversation"
    new_thread = memory_service.create_thread(thread_id=t_id, title=title)
    return {"success": True, "thread": new_thread}

@app.get("/api/threads/{thread_id}")
async def get_thread_details(thread_id: str):
    return {"success": True, "thread": memory_service.get_thread(thread_id)}

@app.patch("/api/threads/{thread_id}")
async def update_thread_title(thread_id: str, data: ThreadUpdate):
    return {"success": True, "thread": memory_service.update_thread_title(thread_id, data.title)}

@app.post("/api/threads/{thread_id}/pin")
async def toggle_thread_pin(thread_id: str):
    return {"success": True, "thread": memory_service.toggle_pin(thread_id)}

@app.delete("/api/threads/{thread_id}")
async def delete_thread_endpoint(thread_id: str):
    success = memory_service.delete_thread(thread_id)
    return {"success": success}

@app.get("/api/threads/{thread_id}/export")
async def export_thread_endpoint(thread_id: str, format: str = "markdown"):
    content = memory_service.export_thread(thread_id, format)
    
    if format == "json":
        return Response(content=content, media_type="application/json", headers={"Content-Disposition": f"attachment; filename={thread_id}.json"})
    elif format == "text":
        return Response(content=content, media_type="text/plain", headers={"Content-Disposition": f"attachment; filename={thread_id}.txt"})
    else:
        return Response(content=content, media_type="text/markdown", headers={"Content-Disposition": f"attachment; filename={thread_id}.md"})

# Mount Frontend static files
frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
if os.path.exists(frontend_dir):
    app.mount("/static", StaticFiles(directory=frontend_dir), name="static")

    @app.get("/")
    async def serve_index():
        index_file = os.path.join(frontend_dir, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
        return {"message": "Frontend index.html loading..."}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=settings.PORT, reload=True)
