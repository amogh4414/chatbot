import asyncio
import sys
import os

# Set UTF-8 encoding for stdout
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

# Add backend to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "backend")))

from services.memory_service import memory_service
from services.file_parser import parse_file_bytes
from services.groq_service import groq_service

async def run_tests():
    print("[TEST] Running Pulse AI Backend Automated Unit Tests...")

    # Test 1: Memory Service Thread Management
    t_id = "test-unit-thread-1"
    thread = memory_service.get_thread(t_id)
    assert thread["id"] == t_id, "Thread ID mismatch"
    print("  [OK] Thread retrieval passed")

    # Test 2: Add Message Node
    msg = memory_service.add_message(t_id, {
        "role": "user",
        "content": "Hello Pulse! How fast is Groq?"
    })
    assert msg["role"] == "user", "Message role error"
    assert thread["title"].startswith("Hello Pulse!"), "Title auto-summarization error"
    print("  [OK] Message node addition and title summarization passed")

    # Test 3: Sliding Context Payload
    payload = memory_service.build_context_payload(t_id, "System prompt", [], "Tell me more")
    assert len(payload) >= 2, "Context window payload length invalid"
    assert payload[0]["role"] == "system"
    print("  [OK] Sliding context memory builder passed")

    # Test 4: File Parser
    fake_code = b"function add(a, b) { return a + b; }"
    parsed = await parse_file_bytes("math.js", "application/javascript", fake_code)
    assert parsed["filename"] == "math.js"
    assert "function add" in parsed["extractedText"]
    print("  [OK] File parser (Code/Text) passed")

    # Test 5: Groq Fallback Streaming
    chunks = []
    async for chunk in groq_service.stream_chat(
        messages=[{"role": "user", "content": "Explain React state"}],
        model="llama-3.3-70b-versatile"
    ):
        chunks.append(chunk)

    assert len(chunks) > 0, "No stream chunks emitted"
    assert any("data: [DONE]" in c for c in chunks), "Missing DONE terminal chunk"
    print(f"  [OK] SSE Streaming response passed ({len(chunks)} chunks received)")

    print("\n[SUCCESS] ALL BACKEND TESTS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    asyncio.run(run_tests())
