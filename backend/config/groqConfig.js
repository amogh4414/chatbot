import dotenv from 'dotenv';
dotenv.config();

export const GROQ_CONFIG = {
  apiKey: process.env.GROQ_API_KEY || '',
  defaultModel: process.env.DEFAULT_MODEL || 'llama-3.3-70b-versatile',
  memoryWindowSize: parseInt(process.env.MEMORY_WINDOW_SIZE || '15', 10),
  
  availableModels: [
    {
      id: 'llama-3.3-70b-versatile',
      name: 'Llama 3.3 70B Versatile',
      provider: 'Meta via Groq',
      badge: 'Flagship',
      contextWindow: 128000,
      description: 'State-of-the-art general intelligence, complex reasoning, and coding on Groq LPU'
    },
    {
      id: 'deepseek-r1-distill-llama-70b',
      name: 'DeepSeek R1 Distill 70B',
      provider: 'DeepSeek / Meta via Groq',
      badge: 'Reasoning',
      contextWindow: 128000,
      description: 'Deep chain-of-thought mathematical reasoning, logic puzzle, and architectural analysis'
    },
    {
      id: 'llama-3.1-8b-instant',
      name: 'Llama 3.1 8B Instant',
      provider: 'Meta via Groq',
      badge: 'Ultra Fast',
      contextWindow: 128000,
      description: 'Sub-second blazing fast generation for instant queries and snappy chat'
    },
    {
      id: 'mixtral-8x7b-32768',
      name: 'Mixtral 8x7B 32k',
      provider: 'Mistral AI via Groq',
      badge: 'Balanced',
      contextWindow: 32768,
      description: 'High-throughput mixture-of-experts model for versatile creative & technical workflows'
    },
    {
      id: 'gemma2-9b-it',
      name: 'Gemma 2 9B IT',
      provider: 'Google via Groq',
      badge: 'Compact',
      contextWindow: 8192,
      description: 'Google instruction-tuned lightweight model optimized for concise analysis'
    }
  ],

  defaultPersonas: [
    {
      id: 'general',
      name: 'Pulse AI Assistant',
      icon: 'Sparkles',
      description: 'Versatile, thoughtful, and precise assistant inspired by Lovable.ai intelligence',
      prompt: 'You are Pulse AI, an elite conversational AI built with the aesthetic and speed of high-performance modern software. Provide elegant, concise, accurate, and deeply helpful answers. Format all code cleanly in fenced code blocks with language tags. When answering, structure key takeaways logically with clear headers and bullet points.'
    },
    {
      id: 'senior-dev',
      name: 'Lead Software Architect',
      icon: 'Code2',
      description: 'Applies Addy Osmani engineering rigor, clean code, scalable system design, and testing',
      prompt: 'You are a Senior Lead Software Architect. Follow strict engineering best practices, spec-first thinking, clean architecture, defensive programming, and rigorous testing patterns. Always provide production-ready, clean, well-commented code.'
    },
    {
      id: 'ui-ux-designer',
      name: 'Lovable UI/UX Specialist',
      icon: 'Palette',
      description: 'Master of modern web design, glassmorphism, micro-interactions, and accessibility',
      prompt: 'You are a Senior UI/UX Designer & Frontend Engineer specializing in the modern Lovable.ai / Vercel design language. You excel at glassmorphic layouts, bento grids, responsive UI tokens, accessible color palettes, and fluid CSS micro-animations.'
    },
    {
      id: 'data-analyst',
      name: 'Data & Document Analyst',
      icon: 'FileSpreadsheet',
      description: 'Extracts deep insights, patterns, and summaries from attached documents & data',
      prompt: 'You are an expert Data & Document Intelligence Analyst. Ingest all attached file contexts, extract critical metrics, identify hidden trends, and present structured markdown summaries, tables, and actionable insights.'
    }
  ]
};
