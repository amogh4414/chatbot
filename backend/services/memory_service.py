import os
import json
import re
from datetime import datetime
from typing import Dict, List, Optional
from config import settings

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))
THREADS_FILE = os.path.join(DATA_DIR, "threads.json")

class MemoryService:
    def __init__(self):
        self.threads: Dict[str, dict] = {}
        self._load_from_disk()

    def _ensure_data_dir(self):
        os.makedirs(DATA_DIR, exist_ok=True)

    def _load_from_disk(self):
        try:
            self._ensure_data_dir()
            if os.path.exists(THREADS_FILE):
                with open(THREADS_FILE, "r", encoding="utf-8") as f:
                    self.threads = json.load(f)
        except Exception as e:
            print(f"[WARN] Could not load threads from disk: {e}")
            self.threads = {}

    def _save_to_disk(self):
        try:
            self._ensure_data_dir()
            with open(THREADS_FILE, "w", encoding="utf-8") as f:
                json.dump(self.threads, f, indent=2, ensure_ascii=False)
        except Exception as e:
            print(f"[ERROR] Could not save threads to disk: {e}")

    def get_thread(self, thread_id: str) -> dict:
        if thread_id not in self.threads:
            self.threads[thread_id] = {
                "id": thread_id,
                "title": "New Conversation",
                "createdAt": datetime.utcnow().isoformat(),
                "updatedAt": datetime.utcnow().isoformat(),
                "isPinned": False,
                "personaId": "general",
                "messages": [],
                "entities": [],
                "topics": [],
                "files": []
            }
            self._save_to_disk()
        return self.threads[thread_id]

    def create_thread(self, thread_id: Optional[str] = None, title: Optional[str] = None) -> dict:
        t_id = thread_id or f"thread_{int(datetime.utcnow().timestamp()*1000)}"
        thread = {
            "id": t_id,
            "title": title or "New Conversation",
            "createdAt": datetime.utcnow().isoformat(),
            "updatedAt": datetime.utcnow().isoformat(),
            "isPinned": False,
            "personaId": "general",
            "messages": [],
            "entities": [],
            "topics": [],
            "files": []
        }
        self.threads[t_id] = thread
        self._save_to_disk()
        return thread

    def get_all_threads(self) -> List[dict]:
        threads_list = []
        for t in self.threads.values():
            threads_list.append({
                "id": t["id"],
                "title": t.get("title", "Untitled Conversation"),
                "createdAt": t.get("createdAt", datetime.utcnow().isoformat()),
                "updatedAt": t.get("updatedAt", datetime.utcnow().isoformat()),
                "isPinned": t.get("isPinned", False),
                "personaId": t.get("personaId", "general"),
                "messageCount": len(t.get("messages", [])),
                "entities": t.get("entities", []),
                "topics": t.get("topics", [])
            })

        # Sort: pinned first, then by updatedAt descending
        threads_list.sort(key=lambda x: x["updatedAt"], reverse=True)
        threads_list.sort(key=lambda x: not x["isPinned"])
        return threads_list

    def update_thread_title(self, thread_id: str, title: str) -> dict:
        thread = self.get_thread(thread_id)
        thread["title"] = title.strip()
        thread["updatedAt"] = datetime.utcnow().isoformat()
        self._save_to_disk()
        return thread

    def toggle_pin(self, thread_id: str) -> dict:
        thread = self.get_thread(thread_id)
        thread["isPinned"] = not thread.get("isPinned", False)
        thread["updatedAt"] = datetime.utcnow().isoformat()
        self._save_to_disk()
        return thread

    def delete_thread(self, thread_id: str) -> bool:
        if thread_id in self.threads:
            del self.threads[thread_id]
            self._save_to_disk()
            return True
        return False

    def extract_entities(self, text: str) -> List[str]:
        """Simple entity and topic keyword extractor"""
        keywords = re.findall(r'\b[A-Z][a-zA-Z0-9_-]{2,}\b|\b(?:React|FastAPI|Python|JavaScript|Docker|SSE|Graphify|Groq|Lovable|CSS|HTML|SQL|PostgreSQL|Redis|API|LLM|OpenAI|AI)\b', text, re.IGNORECASE)
        # Deduplicate preserving order
        seen = set()
        unique_entities = []
        for k in keywords:
            cap = k.capitalize()
            if cap.lower() not in seen and len(cap) > 2:
                seen.add(cap.lower())
                unique_entities.append(cap)
        return unique_entities[:8]

    def add_message(self, thread_id: str, message_data: dict) -> dict:
        thread = self.get_thread(thread_id)
        
        content = message_data.get("content", "")
        entities = self.extract_entities(content)

        node = {
            "id": message_data.get("id") or f"msg-{int(datetime.utcnow().timestamp()*1000)}",
            "role": message_data.get("role"), # 'user' | 'assistant' | 'system'
            "content": content,
            "files": message_data.get("files", []),
            "timestamp": message_data.get("timestamp") or datetime.utcnow().isoformat(),
            "entities": entities,
            "metadata": message_data.get("metadata", {})
        }

        thread["messages"].append(node)
        thread["updatedAt"] = datetime.utcnow().isoformat()

        # Update thread entities and files
        for e in entities:
            if e not in thread.setdefault("entities", []):
                thread["entities"].append(e)

        if node.get("files"):
            for f in node["files"]:
                if f.get("filename") and f["filename"] not in thread.setdefault("files", []):
                    thread["files"].append(f["filename"])

        # Auto-generate title if this is the first user prompt
        if (thread["title"] == "New Conversation" or not thread["title"]) and node["role"] == "user":
            content_preview = content.strip()[:36]
            thread["title"] = content_preview + ("..." if len(content.strip()) > 36 else "")

        self._save_to_disk()
        return node

    def build_context_payload(
        self,
        thread_id: str,
        system_prompt: str,
        attached_files: list = None,
        user_prompt: str = ""
    ) -> List[dict]:
        thread = self.get_thread(thread_id)
        window_size = settings.MEMORY_WINDOW_SIZE
        payload = []

        # 1. System Node
        if system_prompt:
            # Augment system prompt with thread entity graph context if available
            entity_context = ""
            if thread.get("entities"):
                entity_context = f"\n[Active Conversation Entities/Topics: {', '.join(thread['entities'][:10])}]"
            payload.append({
                "role": "system",
                "content": system_prompt + entity_context
            })

        # 2. Sliding window of historical context
        history = thread["messages"][-window_size:]
        for msg in history:
            if msg["role"] in ["user", "assistant"]:
                payload.append({
                    "role": msg["role"],
                    "content": msg["content"]
                })

        # 3. Augment with attached files if any
        augmented_user_content = user_prompt
        if attached_files and len(attached_files) > 0:
            file_snippets = []
            for idx, f in enumerate(attached_files):
                file_text = f.get("extractedText") or f.get("preview") or ""
                file_snippets.append(f"[Attached Document {idx+1}: {f.get('filename')}]\n{file_text}\n[End of Document {idx+1}]")
            
            file_header = "\n\n".join(file_snippets)
            augmented_user_content = f"{file_header}\n\nUser Instruction / Question:\n{user_prompt}"

        # Ensure latest prompt is present (replace user prompt if already present in history, else append)
        if payload and payload[-1]["role"] == "user":
            payload[-1]["content"] = augmented_user_content
        else:
            payload.append({
                "role": "user",
                "content": augmented_user_content
            })

        return payload

    def export_thread(self, thread_id: str, format_type: str = "markdown") -> str:
        thread = self.get_thread(thread_id)
        
        if format_type == "json":
            return json.dumps(thread, indent=2, ensure_ascii=False)

        if format_type == "text":
            lines = []
            for m in thread["messages"]:
                lines.append(f"[{m['role'].upper()}] ({m['timestamp']}):\n{m['content']}\n")
            return "\n---\n\n".join(lines)

        # Markdown
        md = [f"# {thread['title']}\n", f"*Exported: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC*\n", "---\n"]
        for m in thread["messages"]:
            speaker = "👤 **You**" if m["role"] == "user" else "⚡ **Pulse AI**"
            md.append(f"### {speaker} *({m['timestamp']})*\n")
            md.append(f"{m['content']}\n")
            if m.get("files"):
                file_names = ", ".join([f.get("filename", "File") for f in m["files"]])
                md.append(f"*Attached Documents:* {file_names}\n")
            md.append("\n---\n")

        return "\n".join(md)

memory_service = MemoryService()
