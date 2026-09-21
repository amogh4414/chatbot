import sys
import requests
import json
import time

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

BASE_URL = "http://localhost:5000"

def run_integration_tests():
    print("[INTEGRATION] Starting End-to-End Live API & Frontend Verification against http://localhost:5000...")
    sys.stdout.flush()

    # 1. Verify Index HTML
    res = requests.get(f"{BASE_URL}/", timeout=5)
    assert res.status_code == 200, f"Root returned {res.status_code}"
    assert "Lovable" in res.text or "Pulse" in res.text, "Index HTML missing branding"
    print("  [PASS] 1. Root URL serves Lovable index.html (200 OK)")
    sys.stdout.flush()

    # 2. Verify Static CSS & JS Assets
    css_res = requests.get(f"{BASE_URL}/static/css/style.css", timeout=5)
    assert css_res.status_code == 200, "CSS not served"
    assert "theme-lovable" in css_res.text or "lovable" in css_res.text, "CSS missing design tokens"
    print("  [PASS] 2. Static CSS style.css loaded with Lovable design tokens (200 OK)")
    sys.stdout.flush()

    js_res = requests.get(f"{BASE_URL}/static/js/app.js", timeout=5)
    assert js_res.status_code == 200, "JS not served"
    print("  [PASS] 3. Static JS app.js loaded (200 OK)")
    sys.stdout.flush()

    # 3. Verify Health Check
    health_res = requests.get(f"{BASE_URL}/api/health", timeout=5)
    assert health_res.status_code == 200
    health_data = health_res.json()
    assert health_data.get("status") == "online"
    print(f"  [PASS] 4. Health check online (Engine: {health_data.get('engine')}, hasApiKey: {health_data.get('hasApiKey')})")
    sys.stdout.flush()

    # 4. Verify Model Registry
    config_res = requests.get(f"{BASE_URL}/api/chat/config", timeout=5)
    assert config_res.status_code == 200
    config_data = config_res.json()
    assert len(config_data.get("models", [])) >= 4, "Missing models"
    assert len(config_data.get("personas", [])) >= 4, "Missing personas"
    print(f"  [PASS] 5. Config endpoint verified with {len(config_data['models'])} models and {len(config_data['personas'])} personas")
    sys.stdout.flush()

    # 5. Verify SSE Streaming Endpoint
    stream_payload = {
        "threadId": "test-live-thread",
        "prompt": "Hello! Give a 1 sentence tip for clean software architecture.",
        "model": "llama-3.3-70b-versatile",
        "personaId": "senior-dev",
        "temperature": 0.7
    }
    
    stream_res = requests.post(f"{BASE_URL}/api/chat/stream", json=stream_payload, stream=True, timeout=20)
    assert stream_res.status_code == 200
    
    received_chunks = 0
    full_text = ""
    for line in stream_res.iter_lines(decode_unicode=True):
        if line and line.startswith("data: "):
            received_chunks += 1
            data_content = line.replace("data: ", "").strip()
            if data_content == "[DONE]":
                break
            try:
                parsed = json.loads(data_content)
                if parsed.get("type") in ["chunk", "token"]:
                    full_text += parsed.get("delta", "") or parsed.get("content", "")
            except:
                pass

    assert received_chunks >= 2, "Streaming did not yield chunks"
    assert len(full_text) > 5, "Streaming text empty"
    print(f"  [PASS] 6. SSE Streaming verified ({received_chunks} chunks, {len(full_text)} characters received)")
    sys.stdout.flush()

    # 6. Verify File Ingestion & Parsing
    fake_file_content = b"const LovableEngine = { speed: 'ultra-fast', aesthetic: 'lovable-aura' };"
    files = {"file": ("lovable_engine.js", fake_file_content, "application/javascript")}
    upload_res = requests.post(f"{BASE_URL}/api/files/upload", files=files, timeout=10)
    assert upload_res.status_code == 200
    upload_data = upload_res.json()
    assert upload_data.get("success") is True
    assert upload_data["file"]["filename"] == "lovable_engine.js"
    assert "LovableEngine" in upload_data["file"]["extractedText"]
    print(f"  [PASS] 7. Document & Code Ingestion verified (File: {upload_data['file']['filename']})")
    sys.stdout.flush()

    # 7. Verify Thread Management & Export
    threads_res = requests.get(f"{BASE_URL}/api/threads", timeout=5)
    assert threads_res.status_code == 200
    threads_list = threads_res.json().get("threads", [])
    assert len(threads_list) > 0, "No threads found"
    
    export_res = requests.get(f"{BASE_URL}/api/threads/test-live-thread/export?format=markdown", timeout=5)
    assert export_res.status_code == 200
    assert "Pulse" in export_res.text or "You" in export_res.text or "Architecture" in export_res.text
    print(f"  [PASS] 8. Thread Persistence & Markdown Export verified")
    sys.stdout.flush()

    print("\n[ALL 8 LIVE INTEGRATION TESTS PASSED 100%]")
    sys.stdout.flush()

if __name__ == "__main__":
    run_integration_tests()
