import { api } from './api.js';

class ModalManager {
  constructor() {
    this.settingsModal = document.getElementById('settingsModal');
    this.personaModal = document.getElementById('personaModal');
    this.exportModal = document.getElementById('exportModal');

    this.settings = {
      apiKey: localStorage.getItem('pulse_groq_api_key') || '',
      model: localStorage.getItem('pulse_model') || 'qwen/qwen3.8-27b',
      personaId: localStorage.getItem('pulse_persona') || 'general',
      temperature: parseFloat(localStorage.getItem('pulse_temp') || '0.7'),
      memoryWindow: parseInt(localStorage.getItem('pulse_memory') || '15', 10)
    };

    this.initEvents();
  }

  initEvents() {
    // Open Settings
    document.getElementById('openSettingsBtn')?.addEventListener('click', () => this.openSettings());
    document.getElementById('closeSettingsBtn')?.addEventListener('click', () => this.closeSettings());

    // Open Personas
    document.getElementById('personaSelectBtn')?.addEventListener('click', () => this.openPersonaModal());
    document.getElementById('closePersonaModalBtn')?.addEventListener('click', () => this.closePersonaModal());

    // Open Export
    document.getElementById('openExportBtn')?.addEventListener('click', () => this.openExportModal());
    document.getElementById('quickExportBtn')?.addEventListener('click', () => this.openExportModal());
    document.getElementById('closeExportModalBtn')?.addEventListener('click', () => this.closeExportModal());

    // Settings Sliders
    const tempInput = document.getElementById('settingsTemperature');
    const tempDisplay = document.getElementById('tempValueDisplay');
    if (tempInput && tempDisplay) {
      tempInput.addEventListener('input', (e) => {
        tempDisplay.textContent = parseFloat(e.target.value).toFixed(2);
      });
    }

    const memoryInput = document.getElementById('settingsMemoryWindow');
    const memoryDisplay = document.getElementById('memoryValueDisplay');
    if (memoryInput && memoryDisplay) {
      memoryInput.addEventListener('input', (e) => {
        memoryDisplay.textContent = `${e.target.value} turns`;
      });
    }

    // Toggle Key Visibility
    document.getElementById('toggleKeyVisibility')?.addEventListener('click', () => {
      const keyInput = document.getElementById('settingsApiKey');
      if (keyInput) {
        keyInput.type = keyInput.type === 'password' ? 'text' : 'password';
      }
    });

    // Save Settings
    document.getElementById('saveSettingsBtn')?.addEventListener('click', () => this.saveSettings());
    
    // Reset Settings
    document.getElementById('resetSettingsBtn')?.addEventListener('click', () => this.resetSettings());

    // Health Test
    document.getElementById('testHealthBtn')?.addEventListener('click', () => this.testBackendHealth());

    // Export Options
    document.querySelectorAll('.export-card, .export-option-card').forEach(card => {
      card.addEventListener('click', (e) => {
        const format = card.getAttribute('data-format') || 'markdown';
        this.executeExport(format);
      });
    });

    // Close on overlay click
    [this.settingsModal, this.personaModal, this.exportModal].forEach(modal => {
      modal?.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
      });
    });
  }

  openSettings() {
    const keyInput = document.getElementById('settingsApiKey');
    const modelSelect = document.getElementById('settingsModelSelect');
    const tempInput = document.getElementById('settingsTemperature');
    const tempDisplay = document.getElementById('tempValueDisplay');
    const memoryInput = document.getElementById('settingsMemoryWindow');
    const memoryDisplay = document.getElementById('memoryValueDisplay');

    if (keyInput) keyInput.value = this.settings.apiKey;
    if (modelSelect) modelSelect.value = this.settings.model;
    if (tempInput) tempInput.value = this.settings.temperature;
    if (tempDisplay) tempDisplay.textContent = this.settings.temperature.toFixed(2);
    if (memoryInput) memoryInput.value = this.settings.memoryWindow;
    if (memoryDisplay) memoryDisplay.textContent = `${this.settings.memoryWindow} turns`;

    this.settingsModal?.classList.remove('hidden');
    this.testBackendHealth();
  }

  closeSettings() {
    this.settingsModal?.classList.add('hidden');
  }

  saveSettings() {
    const keyInput = document.getElementById('settingsApiKey');
    const modelSelect = document.getElementById('settingsModelSelect');
    const tempInput = document.getElementById('settingsTemperature');
    const memoryInput = document.getElementById('settingsMemoryWindow');

    if (keyInput) {
      this.settings.apiKey = keyInput.value.trim();
      localStorage.setItem('pulse_groq_api_key', this.settings.apiKey);
    }
    if (modelSelect) {
      this.settings.model = modelSelect.value;
      localStorage.setItem('pulse_model', this.settings.model);
      window.updateActiveModelUI?.(this.settings.model);
    }
    if (tempInput) {
      this.settings.temperature = parseFloat(tempInput.value);
      localStorage.setItem('pulse_temp', this.settings.temperature);
    }
    if (memoryInput) {
      this.settings.memoryWindow = parseInt(memoryInput.value, 10);
      localStorage.setItem('pulse_memory', this.settings.memoryWindow);
    }

    this.closeSettings();
    window.showToast?.('Settings saved successfully', 'success');
  }

  resetSettings() {
    localStorage.removeItem('pulse_groq_api_key');
    localStorage.removeItem('pulse_model');
    localStorage.removeItem('pulse_temp');
    localStorage.removeItem('pulse_memory');
    this.settings = {
      apiKey: '',
      model: 'llama-3.3-70b-versatile',
      personaId: 'general',
      temperature: 0.7,
      memoryWindow: 15
    };
    this.openSettings();
    window.showToast?.('Settings reset to default', 'info');
  }

  async testBackendHealth() {
    const statusText = document.getElementById('healthStatusText');
    if (!statusText) return;

    statusText.textContent = 'Checking connection...';
    try {
      const health = await api.checkHealth();
      const keyStatus = health.hasApiKey || this.settings.apiKey ? 'Live Groq API Key Active' : 'Demo Simulation Mode (Ready)';
      statusText.textContent = `Backend Online • ${keyStatus}`;
    } catch (err) {
      statusText.textContent = 'Backend Offline - Start server on port 5000';
    }
  }

  openPersonaModal() {
    this.personaModal?.classList.remove('hidden');
  }

  closePersonaModal() {
    this.personaModal?.classList.add('hidden');
  }

  renderPersonas(personas) {
    const container = document.getElementById('personaGridContainer');
    if (!container) return;

    container.innerHTML = personas.map(p => `
      <div class="persona-card ${p.id === this.settings.personaId ? 'active' : ''}" data-id="${p.id}">
        <div class="persona-card-header">
          <i data-lucide="${p.icon || 'sparkles'}" class="icon-sm text-purple"></i>
          <span class="persona-card-title">${p.name}</span>
        </div>
        <p class="persona-card-desc">${p.description}</p>
      </div>
    `).join('');

    container.querySelectorAll('.persona-card').forEach(card => {
      card.addEventListener('click', () => {
        const pId = card.getAttribute('data-id');
        this.selectPersona(pId, personas);
      });
    });

    if (window.lucide) window.lucide.createIcons();
  }

  renderModelOptions(models) {
    const select = document.getElementById('settingsModelSelect');
    if (!select || !models) return;

    select.innerHTML = models.map(m => `
      <option value="${m.id}" ${m.id === this.settings.model ? 'selected' : ''}>
        ${m.name} (${m.badge || 'Groq'})
      </option>
    `).join('');
  }

  selectPersona(personaId, personas) {
    this.settings.personaId = personaId;
    localStorage.setItem('pulse_persona', personaId);

    const persona = personas.find(p => p.id === personaId) || personas[0];
    const nameEl = document.getElementById('currentPersonaName');
    const iconEl = document.getElementById('currentPersonaIcon');

    if (nameEl) nameEl.textContent = persona.name;
    if (iconEl) iconEl.setAttribute('data-lucide', persona.icon || 'sparkles');

    this.closePersonaModal();
    if (window.lucide) window.lucide.createIcons();
    window.showToast?.(`Switched persona to: ${persona.name}`, 'info');
  }

  openExportModal() {
    this.exportModal?.classList.remove('hidden');
  }

  closeExportModal() {
    this.exportModal?.classList.add('hidden');
  }

  executeExport(format) {
    const threadId = window.activeThreadId || `thread-current`;
    const url = api.getExportUrl(threadId, format);
    
    // Trigger download
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${threadId}.${format === 'markdown' ? 'md' : format}`);
    document.body.appendChild(link);
    link.click();
    link.remove();

    this.closeExportModal();
    window.showToast?.(`Exported conversation as ${format.toUpperCase()}`, 'success');
  }
}

export const modalManager = new ModalManager();
