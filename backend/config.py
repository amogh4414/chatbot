import os
from dotenv import load_dotenv

load_dotenv(override=True)

class Settings:
    PORT: int = int(os.getenv("PORT", 5000))
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    DEFAULT_MODEL: str = os.getenv("DEFAULT_MODEL", "qwen/qwen3.8-27b")
    MEMORY_WINDOW_SIZE: int = int(os.getenv("MEMORY_WINDOW_SIZE", 15))

    FALLBACK_MODELS = [
        {
            "id": "qwen/qwen3.8-27b",
            "name": "Qwen 3.8 27B",
            "provider": "Qwen via Groq",
            "badge": "Flagship Fast",
            "contextWindow": 128000,
            "description": "High-speed reasoning, coding, and versatile general intelligence on Groq LPU"
        },
        {
            "id": "groq/compound",
            "name": "Groq Compound",
            "provider": "Groq LPU",
            "badge": "High Power",
            "contextWindow": 128000,
            "description": "Advanced multi-stage reasoning and deep conversational intelligence"
        },
        {
            "id": "groq/compound-mini",
            "name": "Groq Compound Mini",
            "provider": "Groq LPU",
            "badge": "Instant",
            "contextWindow": 128000,
            "description": "Sub-second ultra-low latency responses for snappy interactive chat"
        },
        {
            "id": "openai/gpt-oss-120b",
            "name": "GPT-OSS 120B",
            "provider": "OpenAI / Groq",
            "badge": "Large Model",
            "contextWindow": 128000,
            "description": "Large-scale open weights model optimized for complex synthesis"
        },
        {
            "id": "openai/gpt-oss-20b",
            "name": "GPT-OSS 20B",
            "provider": "OpenAI / Groq",
            "badge": "Compact",
            "contextWindow": 64000,
            "description": "Fast, balanced open-weight model for rapid queries"
        }
    ]

    DEFAULT_PERSONAS = [
        {
            "id": "general",
            "name": "Pulse AI Assistant",
            "icon": "sparkles",
            "description": "Versatile, thoughtful, and precise assistant with Lovable design brilliance",
            "prompt": "You are Pulse AI, an elite conversational AI built with high-speed Groq LPU inference and Lovable.ai aesthetics. Provide elegant, concise, accurate, and deeply helpful answers. Format all code cleanly in fenced code blocks with language tags. Structure answers with clear headings and bullet points."
        },
        {
            "id": "senior-dev",
            "name": "Lead Software Architect",
            "icon": "code",
            "description": "Applies Addy Osmani engineering patterns, clean code, scalable system design, and testing",
            "prompt": "You are a Senior Lead Software Architect. Follow strict engineering best practices, spec-first thinking, clean modular architecture, defensive programming, and rigorous testing patterns. Always provide production-ready, clean, well-commented code."
        },
        {
            "id": "ui-ux-designer",
            "name": "Lovable UI/UX Specialist",
            "icon": "palette",
            "description": "Master of modern web design, glassmorphism, micro-interactions, and accessibility",
            "prompt": "You are a Senior UI/UX Designer & Frontend Specialist specializing in modern glassmorphic web design, bento grids, responsive UI tokens, accessible color palettes, and fluid CSS micro-animations."
        },
        {
            "id": "data-analyst",
            "name": "Data & Document Analyst",
            "icon": "file-text",
            "description": "Extracts deep insights, patterns, and summaries from attached documents & data",
            "prompt": "You are an expert Data & Document Intelligence Analyst. Ingest all attached file contexts, extract critical metrics, identify hidden patterns, and present structured markdown summaries, tables, and actionable insights."
        }
    ]

settings = Settings()
