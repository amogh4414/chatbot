import sys
import json
import time
import requests

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

BASE_URL = "http://localhost:5000"

def stream_and_collect(payload):
    res = requests.post(f"{BASE_URL}/api/chat/stream", json=payload, stream=True, timeout=25)
    assert res.status_code == 200, f"Status code: {res.status_code}"
    
    tokens = []
    full_text = ""
    done_metrics = None
    
    for line in res.iter_lines(decode_unicode=True):
        if line and line.startswith("data: "):
            content = line[6:].strip()
            if content == "[DONE]":
                break
            try:
                data = json.loads(content)
                if data.get("type") in ["token", "chunk"]:
                    token = data.get("delta") or data.get("content") or ""
                    tokens.append(token)
                    full_text += token
                elif data.get("type") == "done":
                    done_metrics = data.get("metrics")
                elif data.get("type") == "error":
                    print(f"  [Stream Event Error]: {data.get('error')}")
            except Exception as e:
                pass
                
    time.sleep(1)
    return tokens, full_text, done_metrics

def run_tests():
    print("==================================================")
    print("RUNNING PULSE AI SPECIFICATION VERIFICATION SUITE")
    print("==================================================")

    # ----------------------------------------------------
    # TEST 1: Input: "hi"
    # ----------------------------------------------------
    print("\n--- TEST 1: Input 'hi' ---")
    thread_1 = f"test-thread-hi-{int(requests.get(f'{BASE_URL}/api/health').elapsed.total_seconds()*1000)}"
    t1_payload = {
        "threadId": thread_1,
        "prompt": "hi",
        "model": "qwen/qwen3.8-27b",
        "personaId": "general"
    }
    tokens, full_text, metrics = stream_and_collect(t1_payload)
    print(f"Tokens received: {len(tokens)}")
    print(f"Full text: {full_text}")
    print(f"Metrics: {metrics}")
    assert len(tokens) > 0, "No tokens received for TEST 1"
    assert len(full_text.strip()) > 0, "Empty response for TEST 1"
    print("TEST 1: PASS")

    # ----------------------------------------------------
    # TEST 2: Explain REST API
    # ----------------------------------------------------
    print("\n--- TEST 2: 'Explain what a REST API is in one paragraph' ---")
    t2_payload = {
        "threadId": thread_1,
        "prompt": "Explain what a REST API is in one paragraph",
        "model": "qwen/qwen3.8-27b",
        "personaId": "senior-dev"
    }
    tokens_2, full_text_2, metrics_2 = stream_and_collect(t2_payload)
    print(f"Tokens received: {len(tokens_2)}")
    print(f"Response excerpt: {full_text_2[:150]}...")
    assert len(tokens_2) >= 10, "Too few tokens for TEST 2"
    assert "api" in full_text_2.lower() or "rest" in full_text_2.lower() or "http" in full_text_2.lower(), "Irrelevant response"
    print("TEST 2: PASS")

    # ----------------------------------------------------
    # TEST 3: Memory ("My name is Alex" -> "What is my name?")
    # ----------------------------------------------------
    print("\n--- TEST 3: Memory ('My name is Alex' -> 'What is my name?') ---")
    mem_thread = f"test-memory-thread-{int(requests.get(f'{BASE_URL}/api/health').elapsed.total_seconds()*1000)}"
    
    # Step A: Introduce name
    p3_a = {
        "threadId": mem_thread,
        "prompt": "My name is Alex.",
        "model": "qwen/qwen3.8-27b",
        "personaId": "general"
    }
    _, text_3a, _ = stream_and_collect(p3_a)
    print(f"Step A response: {text_3a}")
    
    # Step B: Ask name
    p3_b = {
        "threadId": mem_thread,
        "prompt": "What is my name?",
        "model": "qwen/qwen3.8-27b",
        "personaId": "general"
    }
    _, text_3b, _ = stream_and_collect(p3_b)
    print(f"Step B response: {text_3b}")
    assert "alex" in text_3b.lower(), f"Expected 'Alex' in response, got: '{text_3b}'"
    print("TEST 3: PASS (Memory successfully retained Alex)")

    # ----------------------------------------------------
    # TEST 4: Thread Persistence
    # ----------------------------------------------------
    print("\n--- TEST 4: Thread Persistence ---")
    t_res = requests.get(f"{BASE_URL}/api/threads/{mem_thread}")
    assert t_res.status_code == 200, "Failed to get thread"
    thread_data = t_res.json().get("thread", {})
    messages = thread_data.get("messages", [])
    print(f"Persisted messages count in thread '{mem_thread}': {len(messages)}")
    assert len(messages) >= 4, f"Expected at least 4 messages (2 user + 2 assistant), got {len(messages)}"
    roles = [m["role"] for m in messages]
    print(f"Message roles: {roles}")
    assert roles == ["user", "assistant", "user", "assistant"], f"Roles order mismatch: {roles}"
    print("TEST 4: PASS (Thread and messages persist on server)")

    # ----------------------------------------------------
    # TEST 5: Model Selection
    # ----------------------------------------------------
    print("\n--- TEST 5: Model Selection ---")
    models_cfg = requests.get(f"{BASE_URL}/api/chat/config").json().get("models", [])
    print(f"Available models count: {len(models_cfg)}")
    model_ids = [m["id"] for m in models_cfg]
    print(f"Model IDs: {model_ids}")
    
    # Pick a different model, e.g. groq/compound-mini or groq/compound
    alt_model = "groq/compound-mini" if "groq/compound-mini" in model_ids else model_ids[0]
    print(f"Testing alternate model: {alt_model}")
    
    t5_payload = {
        "threadId": f"test-model-{int(requests.get(f'{BASE_URL}/api/health').elapsed.total_seconds()*1000)}",
        "prompt": "Give me one sentence about artificial intelligence.",
        "model": alt_model,
        "personaId": "general"
    }
    tokens_5, full_text_5, metrics_5 = stream_and_collect(t5_payload)
    print(f"Tokens received: {len(tokens_5)}")
    print(f"Response: {full_text_5}")
    print(f"Inference metrics: {metrics_5}")
    assert len(full_text_5) > 10, "Empty response from alternate model"
    print("TEST 5: PASS (Alternate model inference succeeded)")

    print("\n==================================================")
    print("ALL 5 SPECIFICATION TESTS PASSED SUCCESSFULLY!")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
