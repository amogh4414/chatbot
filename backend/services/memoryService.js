import { GROQ_CONFIG } from '../config/groqConfig.js';
import { logger } from '../utils/logger.js';

class MemoryService {
  constructor() {
    // In-memory Graph of Threads and Message Nodes
    this.threads = new Map();
  }

  getThread(threadId) {
    if (!this.threads.has(threadId)) {
      this.threads.set(threadId, {
        id: threadId,
        title: 'New Conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isPinned: false,
        personaId: 'general',
        messages: [],
        entities: new Set(),
        tokenCountEst: 0
      });
    }
    return this.threads.get(threadId);
  }

  getAllThreads() {
    const list = Array.from(this.threads.values()).map(t => ({
      id: t.id,
      title: t.title,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      isPinned: t.isPinned,
      personaId: t.personaId,
      messageCount: t.messages.length
    }));

    return list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  updateThreadTitle(threadId, title) {
    const thread = this.getThread(threadId);
    thread.title = title;
    thread.updatedAt = new Date().toISOString();
    return thread;
  }

  togglePinThread(threadId) {
    const thread = this.getThread(threadId);
    thread.isPinned = !thread.isPinned;
    thread.updatedAt = new Date().toISOString();
    return thread;
  }

  deleteThread(threadId) {
    return this.threads.delete(threadId);
  }

  addMessage(threadId, messageNode) {
    const thread = this.getThread(threadId);
    
    const formattedNode = {
      id: messageNode.id || `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      role: messageNode.role, // 'user' | 'assistant' | 'system'
      content: messageNode.content,
      files: messageNode.files || [],
      timestamp: messageNode.timestamp || new Date().toISOString(),
      metadata: messageNode.metadata || {}
    };

    thread.messages.push(formattedNode);
    thread.updatedAt = new Date().toISOString();

    // Auto-generate title if this is the first user message
    if (thread.title === 'New Conversation' && messageNode.role === 'user') {
      const summary = messageNode.content.trim().slice(0, 36);
      thread.title = summary.length >= 36 ? summary + '...' : summary;
    }

    return formattedNode;
  }

  /**
   * Builds the sliding context window for Groq API payload
   * Keeps the last N turns + injects file context & system prompt
   */
  buildContextPayload(threadId, systemPrompt, attachedFiles = [], userPrompt = '') {
    const thread = this.getThread(threadId);
    const windowSize = GROQ_CONFIG.memoryWindowSize;

    const payload = [];

    // 1. System Node
    if (systemPrompt) {
      payload.push({
        role: 'system',
        content: systemPrompt
      });
    }

    // 2. Sliding Window of Previous History
    const history = thread.messages.slice(-windowSize);
    for (const msg of history) {
      if (msg.role === 'user' || msg.role === 'assistant') {
        payload.push({
          role: msg.role,
          content: msg.content
        });
      }
    }

    // 3. User Current Prompt with Ingested Document Context
    let augmentedUserContent = userPrompt;
    if (attachedFiles && attachedFiles.length > 0) {
      const fileContext = attachedFiles.map((file, idx) => {
        return `[Attached Document ${idx + 1}: ${file.filename}]\n${file.extractedText || file.preview}\n[End of Document ${idx + 1}]`;
      }).join('\n\n');

      augmentedUserContent = `${fileContext}\n\nUser Question/Instruction:\n${userPrompt}`;
    }

    // Only add if not already the latest item
    const lastMessage = payload[payload.length - 1];
    if (!lastMessage || lastMessage.role !== 'user' || lastMessage.content !== augmentedUserContent) {
      payload.push({
        role: 'user',
        content: augmentedUserContent
      });
    }

    logger.info(`Built context payload for thread ${threadId}: ${payload.length} messages in window.`);
    return payload;
  }

  exportThread(threadId, format = 'markdown') {
    const thread = this.getThread(threadId);
    
    if (format === 'json') {
      return JSON.stringify(thread, null, 2);
    }

    if (format === 'text') {
      return thread.messages.map(m => `[${m.role.toUpperCase()}] (${m.timestamp}):\n${m.content}\n`).join('\n---\n\n');
    }

    // Default Markdown
    let md = `# ${thread.title}\n\n*Created: ${new Date(thread.createdAt).toLocaleString()}*\n\n---\n\n`;
    thread.messages.forEach(m => {
      const speaker = m.role === 'user' ? '👤 **You**' : '⚡ **Pulse AI**';
      md += `### ${speaker} *(${new Date(m.timestamp).toLocaleTimeString()})*\n\n${m.content}\n\n`;
      if (m.files && m.files.length > 0) {
        md += `*Attached Files:* ${m.files.map(f => f.filename).join(', ')}\n\n`;
      }
      md += `---\n\n`;
    });
    return md;
  }
}

export const memoryService = new MemoryService();
