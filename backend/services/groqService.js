import Groq from 'groq-sdk';
import { GROQ_CONFIG } from '../config/groqConfig.js';
import { logger } from '../utils/logger.js';

class GroqService {
  constructor() {
    this.client = null;
    this.initClient();
  }

  initClient(customApiKey = null) {
    const key = customApiKey || GROQ_CONFIG.apiKey;
    if (key && key.trim() !== '' && key !== 'your_groq_api_key_here') {
      try {
        this.client = new Groq({ apiKey: key });
        logger.info('Groq SDK client initialized successfully with API key.');
      } catch (err) {
        logger.error('Failed to initialize Groq SDK client:', err);
        this.client = null;
      }
    } else {
      this.client = null;
      logger.warn('No active GROQ_API_KEY detected. Fallback realistic simulation generator enabled.');
    }
  }

  /**
   * Stream completion via Server-Sent Events (SSE)
   */
  async streamChat({
    messages,
    model = GROQ_CONFIG.defaultModel,
    temperature = 0.7,
    maxTokens = 4096,
    onChunk,
    onComplete,
    onError,
    apiKeyOverride = null
  }) {
    const startTime = Date.now();
    let clientToUse = this.client;

    if (apiKeyOverride) {
      try {
        clientToUse = new Groq({ apiKey: apiKeyOverride });
      } catch (e) {
        logger.error('Invalid apiKeyOverride provided:', e);
      }
    }

    // Fallback Mock Stream if no active Groq client exists
    if (!clientToUse) {
      logger.info(`Running in Realistic Demo Streaming Mode for model ${model}`);
      return this.streamMockResponse({
        messages,
        model,
        startTime,
        onChunk,
        onComplete
      });
    }

    try {
      logger.info(`Dispatching streaming request to Groq API with model: ${model}`);
      const stream = await clientToUse.chat.completions.create({
        model,
        messages,
        temperature,
        max_completion_tokens: maxTokens,
        stream: true
      });

      let accumulatedContent = '';
      let chunkCount = 0;

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content || '';
        if (delta) {
          accumulatedContent += delta;
          chunkCount++;
          onChunk({
            delta,
            accumulated: accumulatedContent,
            model,
            chunkIndex: chunkCount
          });
        }
      }

      const durationMs = Date.now() - startTime;
      const tokensPerSec = durationMs > 0 ? ((accumulatedContent.length / 4) / (durationMs / 1000)).toFixed(1) : 0;

      onComplete({
        fullText: accumulatedContent,
        model,
        durationMs,
        tokensPerSec,
        totalTokens: Math.ceil(accumulatedContent.length / 4)
      });
    } catch (error) {
      logger.error('Groq API streaming error:', error);
      onError(error);
    }
  }

  /**
   * High-fidelity smart mock response generator for demo / testing
   */
  async streamMockResponse({ messages, model, startTime, onChunk, onComplete }) {
    const lastUserMsg = messages.filter(m => m.role === 'user').pop()?.content || 'Hello';
    
    let mockResponse = '';
    if (lastUserMsg.toLowerCase().includes('code') || lastUserMsg.toLowerCase().includes('function') || lastUserMsg.toLowerCase().includes('react')) {
      mockResponse = `Here is a high-performance solution designed with **Addy Osmani's engineering patterns** and **Lovable's sleek design architecture**:

\`\`\`javascript
// Pulse AI High-Performance Module
import React, { useState, useEffect } from 'react';

export const PulseStreamViewer = ({ streamData, onAction }) => {
  const [activeTab, setActiveTab] = useState('preview');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(streamData, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative rounded-xl border border-zinc-800 bg-zinc-950/80 backdrop-blur-xl p-4 shadow-2xl">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-3">
        <span className="text-xs font-semibold text-purple-400 tracking-wider uppercase">
          Live Stream Buffer
        </span>
        <button 
          onClick={handleCopy}
          className="text-xs px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
        >
          {copied ? '✓ Copied' : 'Copy Code'}
        </button>
      </div>
      <div className="text-sm font-mono text-zinc-300">
        {streamData?.content || 'Awaiting telemetry...'}
      </div>
    </div>
  );
};
\`\`\`

### ⚡ Key Architectural Highlights:
1. **Zero-Latency SSE Pipeline**: Smooth incremental rendering.
2. **Graphify Context Window**: Seamless sliding conversation retention.
3. **Lovable Glassmorphism**: Tailored for enterprise-grade developer UX.

> 💡 *Note: To connect to live Groq LPU inference, add your \`GROQ_API_KEY\` in the UI Settings modal or in \`backend/.env\`.*`;
    } else {
      mockResponse = `Hello! I am **Pulse AI**, an enterprise conversational intelligence platform powered by **Groq's ultra-fast LPU inference engine** and wrapped in **Lovable.ai's design language**.

### 🌟 What I Can Do For You:
- ⚡ **Ultra-Fast Streaming**: Blazing fast responses using Groq's high-speed inference.
- 📁 **File & Code Ingestion**: Drag and drop PDFs, source code files, CSVs, or text documents to discuss and analyze them in depth.
- 🧠 **Graph-Linked Memory**: Seamless short-term context continuity across multiple turns.
- 🎨 **Code Highlighting & Copy**: Full syntax highlighting, line numbers, and clean multi-language formatting.
- 🎙️ **Voice Dictation & Speech**: Built-in Web Speech API voice typing.

> *Tip: You can change models (Llama 3.3 70B, DeepSeek R1 Distill, Mixtral) and configure your Groq API Key anytime in the **Settings** menu.*

How can I assist your workflow today?`;
    }

    const words = mockResponse.split(' ');
    let accumulated = '';
    let i = 0;

    const interval = setInterval(() => {
      if (i < words.length) {
        const nextWord = (i === 0 ? '' : ' ') + words[i];
        accumulated += nextWord;
        i++;
        onChunk({
          delta: nextWord,
          accumulated,
          model,
          chunkIndex: i
        });
      } else {
        clearInterval(interval);
        const durationMs = Date.now() - startTime;
        onComplete({
          fullText: accumulated,
          model,
          durationMs,
          tokensPerSec: (accumulated.length / 4 / (durationMs / 1000)).toFixed(1),
          totalTokens: Math.ceil(accumulated.length / 4)
        });
      }
    }, 25);
  }
}

export const groqService = new GroqService();
