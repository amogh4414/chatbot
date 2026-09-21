import time
import asyncio
import json
import os
from typing import AsyncGenerator, List, Optional
from groq import AsyncGroq, Groq
from dotenv import load_dotenv
from config import settings

load_dotenv(override=True)

class GroqService:
    def __init__(self):
        self.client: Optional[AsyncGroq] = None
        self.sync_client: Optional[Groq] = None
        self.available_models: List[dict] = []
        self.primary_model: str = "qwen/qwen3.8-27b"
        self._init_client()

    def _init_client(self, custom_key: Optional[str] = None):
        load_dotenv(override=True)
        key = custom_key or os.getenv("GROQ_API_KEY", "") or settings.GROQ_API_KEY
        
        if key and key.strip() and key != "your_groq_api_key_here":
            clean_key = key.strip()
            try:
                self.client = AsyncGroq(api_key=clean_key)
                self.sync_client = Groq(api_key=clean_key)
                self._discover_models()
                print(f"[INFO] Groq client initialized successfully with key ...{clean_key[-6:]}")
            except Exception as e:
                print(f"[ERROR] Failed to initialize Groq client: {e}")
                self.client = None
                self.sync_client = None
        else:
            self.client = None
            self.sync_client = None

    def _discover_models(self):
        if not self.sync_client:
            self.available_models = settings.FALLBACK_MODELS
            return

        try:
            live_models = self.sync_client.models.list()
            model_ids = [m.id for m in live_models.data]
            print(f"[INFO] Groq Live Models available: {model_ids}")

            # Filter out non-chat models (audio, guardrails)
            chat_models = []
            for m_id in model_ids:
                if any(skip in m_id.lower() for skip in ['whisper', 'guard', 'orpheus']):
                    continue
                
                # Format friendly name & badge
                name_parts = m_id.split('/')
                friendly_name = name_parts[-1].replace('-', ' ').title() if len(name_parts) > 1 else m_id.title()
                
                chat_models.append({
                    "id": m_id,
                    "name": friendly_name,
                    "provider": name_parts[0].capitalize() + " via Groq" if len(name_parts) > 1 else "Groq",
                    "badge": "Active",
                    "contextWindow": 128000,
                    "description": f"High-speed {friendly_name} model running on Groq LPU"
                })

            if chat_models:
                self.available_models = chat_models
                # Set default model to qwen or groq/compound or first available
                preferred = ['qwen/qwen3.8-27b', 'groq/compound', 'groq/compound-mini', 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile']
                for p in preferred:
                    if any(m["id"] == p for m in chat_models):
                        self.primary_model = p
                        break
                else:
                    self.primary_model = chat_models[0]["id"]
            else:
                self.available_models = settings.FALLBACK_MODELS

        except Exception as e:
            print(f"[WARN] Error fetching live Groq models list: {e}")
            self.available_models = settings.FALLBACK_MODELS

    def get_models_list(self) -> List[dict]:
        return self.available_models if self.available_models else settings.FALLBACK_MODELS

    async def stream_chat(
        self,
        messages: List[dict],
        model: str = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        api_key_override: Optional[str] = None
    ) -> AsyncGenerator[str, None]:
        start_time = time.time()
        first_token_time = None
        
        # Check client
        if api_key_override:
            self._init_client(api_key_override)
        elif not self.client:
            self._init_client()

        if not self.client:
            err_msg = "Groq API key is not configured. Please add your GROQ_API_KEY in backend/.env or the Settings modal."
            yield f"data: {json.dumps({'type': 'error', 'error': err_msg})}\n\n"
            yield "data: [DONE]\n\n"
            return

        # Choose model: if requested model is not in available, or failed, fallback to primary_model
        target_model = model or self.primary_model
        valid_ids = [m["id"] for m in self.available_models]
        if valid_ids and target_model not in valid_ids:
            print(f"[WARN] Model '{target_model}' not in active model list. Switching to primary model '{self.primary_model}'")
            target_model = self.primary_model

        # Attempt stream with requested model, fallback if 404
        models_to_try = [target_model]
        if self.primary_model not in models_to_try:
            models_to_try.append(self.primary_model)
        for fallback in ['qwen/qwen3.8-27b', 'groq/compound', 'groq/compound-mini']:
            if fallback not in models_to_try:
                models_to_try.append(fallback)

        success = False
        last_error = None

        for attempt_model in models_to_try:
            try:
                print(f"[INFO] Dispatching stream request to Groq with model: {attempt_model}")
                stream = await self.client.chat.completions.create(
                    model=attempt_model,
                    messages=messages,
                    temperature=temperature,
                    max_completion_tokens=max_tokens,
                    stream=True
                )

                accumulated_content = ""
                chunk_count = 0

                async for chunk in stream:
                    delta = chunk.choices[0].delta.content or ""
                    if delta:
                        if first_token_time is None:
                            first_token_time = time.time()
                        
                        accumulated_content += delta
                        chunk_count += 1
                        data_obj = {
                            "type": "token",
                            "delta": delta,
                            "content": delta,
                            "model": attempt_model,
                            "chunkIndex": chunk_count
                        }
                        yield f"data: {json.dumps(data_obj)}\n\n"

                now = time.time()
                duration_s = max(now - start_time, 0.001)
                ttft_ms = int((first_token_time - start_time) * 1000) if first_token_time else int(duration_s * 1000)
                tokens_est = max(int(len(accumulated_content) / 4), 1)
                tokens_per_sec = round(tokens_est / duration_s, 1)

                done_obj = {
                    "type": "done",
                    "fullText": accumulated_content,
                    "metrics": {
                        "model": attempt_model,
                        "durationMs": int(duration_s * 1000),
                        "ttftMs": ttft_ms,
                        "tokensPerSec": tokens_per_sec,
                        "totalTokens": tokens_est
                    }
                }
                yield f"data: {json.dumps(done_obj)}\n\n"
                yield "data: [DONE]\n\n"
                success = True
                break

            except Exception as e:
                err_str = str(e)
                last_error = err_str
                print(f"[WARN] Error with model '{attempt_model}': {err_str}")
                if "404" in err_str or "model_not_found" in err_str:
                    # Model not found, try next available model in list
                    continue
                else:
                    # Other error (auth, rate limit)
                    break

        if not success:
            user_friendly_error = last_error or "Unable to connect to the AI service"
            if "401" in user_friendly_error or "invalid_api_key" in user_friendly_error:
                user_friendly_error = "Groq authentication failed. Please verify your GROQ_API_KEY."
            elif "429" in user_friendly_error or "rate_limit" in user_friendly_error:
                user_friendly_error = "Groq rate limit reached. Please wait a moment."
            elif "404" in user_friendly_error:
                user_friendly_error = f"Selected model is unavailable on this API key: {last_error}"

            yield f"data: {json.dumps({'type': 'error', 'error': user_friendly_error})}\n\n"
            yield "data: [DONE]\n\n"

groq_service = GroqService()
