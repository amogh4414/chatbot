/**
 * Pulse AI — Main Application Bootstrap & Theme Orchestrator
 */
import { api } from './api.js';
import { chatManager } from './chat.js';
import { sidebarManager } from './sidebar.js';
import { modalManager } from './modals.js';
import { fileManager } from './files.js';

class App {
  constructor() {
    this.models = [];
    this.personas = [];
    this.currentTheme = localStorage.getItem('pulse_theme') || 'lovable';
    this.init();
  }

  async init() {
    console.log('⚡ Initializing Lovable Pulse AI Experience...');
    
    // Global Window Hooks
    window.activeThreadId = `thread-${Date.now()}`;
    window.showToast = this.showToast.bind(this);
    window.startNewChat = this.startNewChat.bind(this);
    window.loadThreadConversation = this.loadThreadConversation.bind(this);
    window.updateActiveModelUI = this.updateActiveModelUI.bind(this);

    this.applyTheme(this.currentTheme);
    this.setupThemeSwitcher();
    this.setupKeyboardShortcuts();
    this.setupTopNavEvents();
    this.setupCapsuleActions();

    try {
      const config = await api.getConfig();
      if (config.success) {
        this.models = config.models || [];
        this.personas = config.personas || [];
        
        // If current stored model is invalid or not in models list, sync with server default
        const validIds = this.models.map(m => m.id);
        if (!validIds.includes(modalManager.settings.model)) {
          console.log(`[MODEL SYNC] Updating model from '${modalManager.settings.model}' to server default '${config.defaultModel}'`);
          modalManager.settings.model = config.defaultModel;
          localStorage.setItem('pulse_model', config.defaultModel);
        }

        modalManager.renderPersonas(this.personas);
        modalManager.renderModelOptions(this.models);
        this.setupModelDropdown(this.models);
        this.updateActiveModelUI(modalManager.settings.model);
      }
    } catch (err) {
      console.warn('[BOOT] Could not fetch server config:', err);
    }

    // Load initial threads
    await sidebarManager.loadThreads();

    // Initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  applyTheme(theme) {
    this.currentTheme = theme;
    localStorage.setItem('pulse_theme', theme);
    document.body.className = `theme-${theme}`;
    document.documentElement.setAttribute('data-theme', theme);

    // Update active tab in navbar
    document.querySelectorAll('.mode-tab').forEach(tab => {
      tab.classList.toggle('active', tab.getAttribute('data-mode') === theme);
    });
  }

  setupThemeSwitcher() {
    document.querySelectorAll('.mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const theme = tab.getAttribute('data-mode') || 'lovable';
        this.applyTheme(theme);
        this.showToast(`Switched view to ${theme.toUpperCase()} mode`, 'info');
      });
    });
  }

  setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      // Ctrl + K -> New Chat
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.startNewChat();
      }
      // Ctrl + B -> Toggle Sidebar
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        document.getElementById('sidebar')?.classList.toggle('collapsed');
      }
      // Ctrl + , -> Settings
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        modalManager.openSettings();
      }
    });
  }

  setupTopNavEvents() {
    document.getElementById('clearChatBtn')?.addEventListener('click', () => {
      if (confirm('Clear current messages?')) {
        chatManager.clearChat();
        this.showToast('Chat cleared', 'info');
      }
    });

    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.toggle('collapsed');
    });

    // User profile click -> Settings
    document.getElementById('userProfileBtn')?.addEventListener('click', () => {
      modalManager.openSettings();
    });
  }

  setupCapsuleActions() {
    // Quick prompt pills on empty state
    document.querySelectorAll('.quick-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const promptText = pill.getAttribute('data-prompt');
        const input = document.getElementById('promptInput');
        if (input && promptText) {
          input.value = promptText;
          input.dispatchEvent(new Event('input'));
          chatManager.submitPrompt();
        }
      });
    });

    // Capsule Build / Model button
    const capsuleModelBtn = document.getElementById('capsuleModelBtn');
    const modelMenu = document.getElementById('modelDropdownMenu');
    if (capsuleModelBtn && modelMenu) {
      capsuleModelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        modelMenu.classList.toggle('hidden');
      });
    }
  }

  setupModelDropdown(models) {
    const btn = document.getElementById('modelSelectBtn');
    const menu = document.getElementById('modelDropdownMenu');
    if (!menu) return;

    menu.innerHTML = models.map(m => `
      <div class="dropdown-item ${m.id === modalManager.settings.model ? 'active' : ''}" data-id="${m.id}">
        <div class="dropdown-item-header">
          <span class="dropdown-item-name">${m.name}</span>
          <span class="dropdown-item-badge">${m.badge || 'Groq'}</span>
        </div>
        <span class="dropdown-item-desc">${m.description}</span>
      </div>
    `).join('');

    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.classList.toggle('hidden');
      });
    }

    menu.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const modelId = item.getAttribute('data-id');
        modalManager.settings.model = modelId;
        localStorage.setItem('pulse_model', modelId);
        
        this.updateActiveModelUI(modelId);
        menu.classList.add('hidden');
        const activeModelObj = models.find(m => m.id === modelId);
        this.showToast(`Active model: ${activeModelObj?.name || modelId}`, 'info');
      });
    });

    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && e.target !== btn) {
        menu.classList.add('hidden');
      }
    });
  }

  updateActiveModelUI(modelId) {
    const model = this.models.find(m => m.id === modelId) || { name: modelId };
    
    const label = document.getElementById('selectedModelLabel');
    const headerPill = document.getElementById('activeModelLabel');
    const capsuleModel = document.getElementById('capsuleModelLabel');
    
    if (label) label.textContent = model.name;
    if (headerPill) headerPill.textContent = model.name;
    if (capsuleModel) capsuleModel.textContent = model.name.split(' ')[0] || 'Model';

    // Highlight in dropdown
    document.querySelectorAll('.dropdown-item').forEach(el => {
      el.classList.toggle('active', el.getAttribute('data-id') === modelId);
    });
  }

  startNewChat() {
    window.activeThreadId = `thread-${Date.now()}`;
    chatManager.clearChat();
    fileManager.clearFiles();
    sidebarManager.loadThreads();
    
    document.getElementById('promptInput')?.focus();
  }

  async loadThreadConversation(threadId) {
    window.activeThreadId = threadId;
    try {
      const res = await api.getThreadDetails(threadId);
      if (res.success && res.thread) {
        chatManager.loadThreadMessages(res.thread.messages || []);
        sidebarManager.loadThreads();
      }
    } catch (err) {
      console.error('[LOAD THREAD ERROR]', err);
      this.showToast('Failed to load conversation', 'error');
    }
  }

  showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';

    let icon = 'info';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'alert-triangle';

    toast.innerHTML = `
      <i data-lucide="${icon}" class="icon-sm ${type === 'success' ? 'text-emerald-400' : (type === 'error' ? 'text-rose-400' : 'text-purple')}"></i>
      <span>${message}</span>
    `;

    container.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease-out';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
}

// Bootstrap on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  new App();
});
