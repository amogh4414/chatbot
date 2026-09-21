import { groqService } from '../services/groqService.js';
import { memoryService } from '../services/memoryService.js';
import { GROQ_CONFIG } from '../config/groqConfig.js';
import { logger } from '../utils/logger.js';

export const handleChatStream = async (req, res) => {
  const {
    threadId = `thread-${Date.now()}`,
    prompt = '',
    model = GROQ_CONFIG.defaultModel,
    personaId = 'general',
    customSystemPrompt = null,
    temperature = 0.7,
    maxTokens = 4096,
    attachedFiles = [],
    apiKeyOverride = null
  } = req.body;

  if (!prompt && (!attachedFiles || attachedFiles.length === 0)) {
    return res.status(400).json({ error: 'Prompt or attached file is required' });
  }

  // Set SSE Headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Find system prompt based on personaId
  let systemPrompt = customSystemPrompt;
  if (!systemPrompt) {
    const matchedPersona = GROQ_CONFIG.defaultPersonas.find(p => p.id === personaId);
    systemPrompt = matchedPersona ? matchedPersona.prompt : GROQ_CONFIG.defaultPersonas[0].prompt;
  }

  // 1. Record User Message in Graphify Memory
  const userMessageNode = memoryService.addMessage(threadId, {
    role: 'user',
    content: prompt,
    files: attachedFiles,
    timestamp: new Date().toISOString()
  });

  // 2. Build Context Payload with sliding window memory + file parsing context
  const contextMessages = memoryService.buildContextPayload(
    threadId,
    systemPrompt,
    attachedFiles,
    prompt
  );

  // Send initial acknowledge event
  res.write(`data: ${JSON.stringify({ type: 'init', threadId, userMessage: userMessageNode })}\n\n`);

  let accumulatedText = '';

  await groqService.streamChat({
    messages: contextMessages,
    model,
    temperature,
    maxTokens,
    apiKeyOverride,
    onChunk: (chunkData) => {
      accumulatedText = chunkData.accumulated;
      res.write(`data: ${JSON.stringify({ type: 'chunk', delta: chunkData.delta, model: chunkData.model })}\n\n`);
    },
    onComplete: (metrics) => {
      // 3. Record Assistant Response Node in Memory
      const assistantMessageNode = memoryService.addMessage(threadId, {
        role: 'assistant',
        content: metrics.fullText,
        timestamp: new Date().toISOString(),
        metadata: {
          model: metrics.model,
          tokensPerSec: metrics.tokensPerSec,
          durationMs: metrics.durationMs,
          totalTokens: metrics.totalTokens
        }
      });

      res.write(`data: ${JSON.stringify({ 
        type: 'done', 
        threadId, 
        message: assistantMessageNode,
        metrics 
      })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    },
    onError: (err) => {
      logger.error('Stream controller error:', err);
      res.write(`data: ${JSON.stringify({ type: 'error', error: err.message || 'Stream generation failed' })}\n\n`);
      res.end();
    }
  });
};

export const getModelsAndPersonas = (req, res) => {
  res.json({
    success: true,
    models: GROQ_CONFIG.availableModels,
    personas: GROQ_CONFIG.defaultPersonas,
    defaultModel: GROQ_CONFIG.defaultModel,
    memoryWindowSize: GROQ_CONFIG.memoryWindowSize
  });
};
