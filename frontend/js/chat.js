import { voiceEngine } from './voice.js';
import { fileManager } from './files.js';
import { modalManager } from './modals.js';
import { sidebarManager } from './sidebar.js';

class ChatManager {
  constructor() {
    this.messagesContainer = document.getElementById('messagesContainer');
    this.emptyState = document.getElementById('emptyState');
    this.streamingIndicator = document.getElementById('streamingIndicator');
    this.chatScrollAnchor = document.getElementById('chatScrollAnchor');
    this.promptInput = document.getElementById('promptInput');
    this.sendBtn = document.getElementById('sendPromptBtn');
    this.sendIcon = document.getElementById('sendIcon');

    this.isStreaming = false;
    this.abortController = null;
    this.currentAssistantMessageEl = null;
    this.currentRawText = '';

    this.initEvents();
    this.setupMarked();
  }

  setupMarked() {
    if (window.marked) {
      window.marked.setOptions({
        highlight: function (code, lang) {
          if (window.hljs && lang && window.hljs.getLanguage(lang)) {
            return window.hljs.highlight(code, { language: lang }).value;
          }
          return window.hljs ? window.hljs.highlightAuto(code).value : code;
        },
        breaks: true,
        gfm: true
      });
    }
  }

  initEvents() {
    // Send Button click
    this.sendBtn?.addEventListener('click', () => {
      if (this.isStreaming) {
        this.abortStream();
      } else {
        this.submitPrompt();
      }
    });

    // Enter to send, Shift+Enter for new line
    this.promptInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!this.isStreaming) this.submitPrompt();
      }
    });

    // Auto-resize textarea and update character & token stats
    this.promptInput?.addEventListener('input', () => {
      this.promptInput.style.height = 'auto';
      this.promptInput.style.height = Math.min(this.promptInput.scrollHeight, 160) + 'px';
      
      const charCount = this.promptInput.value.length;
      const tokenEst = Math.ceil(charCount / 4);
      const charCounter = document.getElementById('promptCharCounter');
      const tokenCounter = document.getElementById('promptTokenEstimate');
      if (charCounter) charCounter.textContent = `${charCount} chars`;
      if (tokenCounter) tokenCounter.textContent = `~${tokenEst} tokens`;
    });

    // Bento Suggestion cards click
    document.querySelectorAll('.bento-card').forEach(card => {
      card.addEventListener('click', () => {
        const prompt = card.getAttribute('data-prompt');
        if (prompt && this.promptInput) {
          this.promptInput.value = prompt;
          this.promptInput.dispatchEvent(new Event('input'));
          this.submitPrompt();
        }
      });
    });

    // Voice Dictation
    const voiceBtn = document.getElementById('voiceInputBtn');
    if (voiceBtn) {
      voiceBtn.addEventListener('click', () => {
        voiceEngine.toggleDictation(
          (text) => {
            if (this.promptInput) {
              this.promptInput.value = text;
              this.promptInput.dispatchEvent(new Event('input'));
            }
          },
          (isListening) => {
            voiceBtn.classList.toggle('active', isListening);
          }
        );
      });
    }
  }

  async submitPrompt() {
    const promptText = this.promptInput.value.trim();
    const attachedFiles = fileManager.getAttachedFiles();

    if (!promptText && attachedFiles.length === 0) return;

    // Switch UI to active chat state
    this.emptyState?.classList.add('hidden');
    this.messagesContainer?.classList.remove('hidden');

    const threadId = window.activeThreadId || `thread-${Date.now()}`;
    window.activeThreadId = threadId;

    // Render User Message
    this.renderUserMessage(promptText, attachedFiles);

    // Reset Input & Files
    this.promptInput.value = '';
    this.promptInput.style.height = 'auto';
    this.promptInput.dispatchEvent(new Event('input'));
    if (this.promptInput) this.promptInput.disabled = true;
    fileManager.clearFiles();

    // Begin SSE Stream
    await this.startStream(threadId, promptText, attachedFiles);
  }

  renderUserMessage(text, files) {
    const row = document.createElement('div');
    row.className = 'message-row user';

    let filesHtml = '';
    if (files && files.length > 0) {
      filesHtml = `<div class="message-attached-files">` +
        files.map(f => `
          <div class="message-file-pill">
            <i data-lucide="${f.isImage ? 'image' : (f.extension === 'pdf' ? 'file-text' : 'code')}" class="icon-xs"></i>
            <span>${f.filename}</span>
          </div>
        `).join('') +
        `</div>`;
    }

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    row.innerHTML = `
      <div class="message-meta user-meta">
        <span class="message-sender">You</span>
        <span class="meta-dot">·</span>
        <span class="message-time">${timeStr}</span>
      </div>
      ${filesHtml}
      <div class="message-bubble user-bubble">${this.escapeHTML(text)}</div>
    `;

    this.messagesContainer.appendChild(row);
    if (window.lucide) window.lucide.createIcons();
    this.scrollToBottom();
  }

  async startStream(threadId, prompt, attachedFiles) {
    this.isStreaming = true;
    this.setSendButtonState(true);
    this.streamingIndicator?.classList.remove('hidden');

    this.abortController = new AbortController();
    this.currentRawText = '';
    this.lastPrompt = prompt;
    this.lastFiles = attachedFiles;

    // Create Assistant Message Placeholder (Left-aligned, flows directly into workspace)
    const assistantRow = document.createElement('div');
    assistantRow.className = 'message-row assistant';
    const msgId = `msg-${Date.now()}`;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    assistantRow.innerHTML = `
      <div class="message-header assistant-header">
        <span class="pulse-sparkle">✦</span>
        <span class="message-sender">Pulse</span>
        <span class="meta-dot">·</span>
        <span class="message-time">${timeStr}</span>
      </div>
      <div class="message-content-flow assistant-content-flow" id="${msgId}"></div>
      <div class="message-actions hidden" id="actions-${msgId}">
        <button class="btn-msg-action btn-copy-msg" data-id="${msgId}" title="Copy markdown response">
          <i data-lucide="copy" class="icon-xs"></i> <span>Copy</span>
        </button>
        <button class="btn-msg-action btn-speak-msg" data-id="${msgId}" title="Read aloud">
          <i data-lucide="volume-2" class="icon-xs"></i> <span>Read</span>
        </button>
      </div>
      <div class="message-telemetry hidden" id="telemetry-${msgId}"></div>
    `;

    this.messagesContainer.appendChild(assistantRow);
    this.currentAssistantMessageEl = document.getElementById(msgId);
    if (window.lucide) window.lucide.createIcons();
    this.scrollToBottom();

    const requestPayload = {
      threadId,
      prompt,
      model: modalManager.settings.model,
      personaId: modalManager.settings.personaId,
      temperature: modalManager.settings.temperature,
      maxTokens: 4096,
      attachedFiles,
      apiKeyOverride: modalManager.settings.apiKey || null
    };

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
        signal: this.abortController.signal
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.detail || errJson.error || `HTTP error ${response.status}`;
        throw new Error(errMsg);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let streamMetrics = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.replace('data: ', '').trim();
            if (dataStr === '[DONE]') {
              break;
            }
            try {
              const data = JSON.parse(dataStr);
              if (data.type === 'token' || data.type === 'chunk') {
                const token = data.delta !== undefined ? data.delta : (data.content || '');
                this.currentRawText += token;
                this.updateAssistantMarkdown(this.currentRawText);
              } else if (data.type === 'done') {
                streamMetrics = data.metrics;
                this.finalizeAssistantMessage(msgId, data.metrics);
              } else if (data.type === 'error') {
                this.renderInlineError(this.currentAssistantMessageEl, data.error);
              }
            } catch (e) {
              // Ignore non-JSON stream lines
            }
          }
        }
      }

      this.finalizeAssistantMessage(msgId, streamMetrics);
    } catch (err) {
      if (err.name === 'AbortError') {
        this.currentRawText += '\n\n*(Generation stopped by user)*';
        this.updateAssistantMarkdown(this.currentRawText);
      } else {
        console.error('[STREAM ERROR]', err);
        this.renderInlineError(this.currentAssistantMessageEl, err.message);
      }
      this.finalizeAssistantMessage(msgId);
    }
  }

  renderInlineError(container, errorMsg) {
    if (!container) return;
    const errorCard = document.createElement('div');
    errorCard.className = 'inline-error-card';
    errorCard.innerHTML = `
      <div class="error-card-header">
        <i data-lucide="alert-triangle" class="icon-sm text-rose-400"></i>
        <span class="error-title">Request Interrupted</span>
      </div>
      <p class="error-desc">${this.escapeHTML(errorMsg || 'Unable to complete the AI response.')}</p>
      <button class="btn-error-retry" type="button">
        <i data-lucide="rotate-cw" class="icon-xs"></i> <span>Retry request</span>
      </button>
    `;
    container.appendChild(errorCard);
    errorCard.querySelector('.btn-error-retry')?.addEventListener('click', () => {
      if (this.lastPrompt) {
        this.promptInput.value = this.lastPrompt;
        this.submitPrompt();
      }
    });
    if (window.lucide) window.lucide.createIcons();
    this.scrollToBottom();
  }

  updateAssistantMarkdown(rawText) {
    if (!this.currentAssistantMessageEl) return;
    
    // Parse markdown and wrap code blocks with copy/preview header
    let html = window.marked ? window.marked.parse(rawText) : rawText;
    this.currentAssistantMessageEl.innerHTML = html;
    
    this.enhanceCodeBlocks(this.currentAssistantMessageEl);
    this.scrollToBottom();
  }

  enhanceCodeBlocks(container) {
    container.querySelectorAll('pre code').forEach(block => {
      const pre = block.parentElement;
      if (pre.parentElement.classList.contains('code-block-container')) return;

      const lang = block.className.match(/language-(\w+)/)?.[1] || 'code';
      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-container';

      wrapper.innerHTML = `
        <div class="code-block-header">
          <span class="code-language">${lang}</span>
          <button class="code-copy-btn"><i data-lucide="copy" class="icon-xs"></i> Copy</button>
        </div>
      `;

      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);

      // Copy Code Event
      const copyBtn = wrapper.querySelector('.code-copy-btn');
      copyBtn?.addEventListener('click', () => {
        navigator.clipboard.writeText(block.innerText);
        copyBtn.innerHTML = '✓ Copied!';
        setTimeout(() => {
          copyBtn.innerHTML = '<i data-lucide="copy" class="icon-xs"></i> Copy';
          if (window.lucide) window.lucide.createIcons();
        }, 2000);
      });
    });

    if (window.lucide) window.lucide.createIcons();
  }

  formatTelemetry(metrics) {
    if (!metrics) return '';
    const model = (metrics.model || modalManager.settings.model || '').replace(/^.*\//, '');
    const modelLabel = model.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const tps = metrics.tokensPerSec ? `${Math.round(metrics.tokensPerSec)} tok/s` : '';
    const dur = metrics.durationMs ? (metrics.durationMs < 1000 ? `${metrics.durationMs}ms` : `${(metrics.durationMs / 1000).toFixed(1)}s`) : '';
    const tokens = metrics.totalTokens ? (metrics.totalTokens >= 1000 ? `${(metrics.totalTokens / 1000).toFixed(1)}k` : metrics.totalTokens) + ' tokens' : '';
    const parts = [modelLabel, tps, dur, tokens].filter(Boolean);
    return parts.join(' · ');
  }

  finalizeAssistantMessage(msgId, metrics = null) {
    this.isStreaming = false;
    this.setSendButtonState(false);
    this.streamingIndicator?.classList.add('hidden');
    if (this.promptInput) {
      this.promptInput.disabled = false;
      this.promptInput.focus();
    }

    // Show actions
    const actionsEl = document.getElementById(`actions-${msgId}`);
    if (actionsEl) {
      actionsEl.classList.remove('hidden');
      
      // Copy Message
      const copyBtn = actionsEl.querySelector('.btn-copy-msg');
      copyBtn?.addEventListener('click', () => {
        navigator.clipboard.writeText(this.currentRawText);
        copyBtn.innerHTML = '<i data-lucide="check" class="icon-xs text-emerald-400"></i> <span>Copied ✓</span>';
        copyBtn.classList.add('btn-copied');
        if (window.lucide) window.lucide.createIcons();
        setTimeout(() => {
          copyBtn.innerHTML = '<i data-lucide="copy" class="icon-xs"></i> <span>Copy</span>';
          copyBtn.classList.remove('btn-copied');
          if (window.lucide) window.lucide.createIcons();
        }, 2000);
      });

      // TTS Read / Pause Toggle
      const speakBtn = actionsEl.querySelector('.btn-speak-msg');
      speakBtn?.addEventListener('click', () => {
        voiceEngine.toggleSpeech(
          this.currentRawText,
          () => {
            speakBtn.innerHTML = '<i data-lucide="pause" class="icon-xs text-purple"></i> <span>Pause</span>';
            speakBtn.classList.add('active-speaking');
            if (window.lucide) window.lucide.createIcons();
          },
          () => {
            speakBtn.innerHTML = '<i data-lucide="volume-2" class="icon-xs"></i> <span>Read</span>';
            speakBtn.classList.remove('active-speaking');
            if (window.lucide) window.lucide.createIcons();
          }
        );
      });
    }

    // Telemetry Footer (Quiet, compact metadata)
    const telemetryEl = document.getElementById(`telemetry-${msgId}`);
    if (telemetryEl && metrics) {
      telemetryEl.classList.remove('hidden');
      telemetryEl.textContent = this.formatTelemetry(metrics);
    }

    sidebarManager.loadThreads();
    if (window.lucide) window.lucide.createIcons();
  }

  abortStream() {
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  setSendButtonState(isStreaming) {
    if (!this.sendBtn || !this.sendIcon) return;
    if (isStreaming) {
      this.sendBtn.classList.add('stop-btn');
      this.sendBtn.title = 'Stop generating';
      this.sendIcon.setAttribute('data-lucide', 'square');
    } else {
      this.sendBtn.classList.remove('stop-btn');
      this.sendBtn.title = 'Send message (Enter)';
      this.sendIcon.setAttribute('data-lucide', 'arrow-up');
    }
    if (window.lucide) window.lucide.createIcons();
  }

  loadThreadMessages(messages) {
    this.messagesContainer.innerHTML = '';
    if (!messages || messages.length === 0) {
      this.emptyState?.classList.remove('hidden');
      this.messagesContainer?.classList.add('hidden');
      return;
    }

    this.emptyState?.classList.add('hidden');
    this.messagesContainer?.classList.remove('hidden');

    for (const msg of messages) {
      if (msg.role === 'user') {
        this.renderUserMessage(msg.content, msg.files);
      } else if (msg.role === 'assistant') {
        const row = document.createElement('div');
        row.className = 'message-row assistant';
        const msgId = msg.id || `msg-${Date.now()}`;
        const timeStr = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

        row.innerHTML = `
          <div class="message-header assistant-header">
            <span class="pulse-sparkle">✦</span>
            <span class="message-sender">Pulse</span>
            <span class="meta-dot">·</span>
            <span class="message-time">${timeStr}</span>
          </div>
          <div class="message-content-flow assistant-content-flow" id="${msgId}"></div>
          <div class="message-actions" id="actions-${msgId}">
            <button class="btn-msg-action btn-copy-msg" data-id="${msgId}" title="Copy response">
              <i data-lucide="copy" class="icon-xs"></i> <span>Copy</span>
            </button>
            <button class="btn-msg-action btn-speak-msg" data-id="${msgId}" title="Read aloud">
              <i data-lucide="volume-2" class="icon-xs"></i> <span>Read</span>
            </button>
          </div>
        `;

        this.messagesContainer.appendChild(row);
        const bubble = document.getElementById(msgId);
        bubble.innerHTML = window.marked ? window.marked.parse(msg.content) : msg.content;
        this.enhanceCodeBlocks(bubble);

        // Copy Event
        const copyBtn = row.querySelector('.btn-copy-msg');
        copyBtn?.addEventListener('click', () => {
          navigator.clipboard.writeText(msg.content);
          copyBtn.innerHTML = '<i data-lucide="check" class="icon-xs text-emerald-400"></i> <span>Copied ✓</span>';
          copyBtn.classList.add('btn-copied');
          if (window.lucide) window.lucide.createIcons();
          setTimeout(() => {
            copyBtn.innerHTML = '<i data-lucide="copy" class="icon-xs"></i> <span>Copy</span>';
            copyBtn.classList.remove('btn-copied');
            if (window.lucide) window.lucide.createIcons();
          }, 2000);
        });

        // Speech Event
        const speakBtn = row.querySelector('.btn-speak-msg');
        speakBtn?.addEventListener('click', () => {
          voiceEngine.toggleSpeech(
            msg.content,
            () => {
              speakBtn.innerHTML = '<i data-lucide="pause" class="icon-xs text-purple"></i> <span>Pause</span>';
              speakBtn.classList.add('active-speaking');
              if (window.lucide) window.lucide.createIcons();
            },
            () => {
              speakBtn.innerHTML = '<i data-lucide="volume-2" class="icon-xs"></i> <span>Read</span>';
              speakBtn.classList.remove('active-speaking');
              if (window.lucide) window.lucide.createIcons();
            }
          );
        });
      }
    }

    if (window.lucide) window.lucide.createIcons();
    this.scrollToBottom();
  }

  clearChat() {
    this.messagesContainer.innerHTML = '';
    this.emptyState?.classList.remove('hidden');
    this.messagesContainer?.classList.add('hidden');
  }

  scrollToBottom() {
    if (this.chatScrollAnchor) {
      this.chatScrollAnchor.scrollIntoView({ behavior: 'smooth' });
    }
  }

  escapeHTML(str) {
    return (str || '').replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }
}

export const chatManager = new ChatManager();
