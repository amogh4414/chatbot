import { api } from './api.js';

class FileManager {
  constructor() {
    this.attachedFiles = [];
    this.pillsContainer = document.getElementById('filePillsContainer');
    this.fileInput = document.getElementById('fileUploadInput');
    this.attachBtn = document.getElementById('attachFileBtn');

    this.initEvents();
  }

  initEvents() {
    if (this.attachBtn && this.fileInput) {
      this.attachBtn.addEventListener('click', () => this.fileInput.click());
      this.fileInput.addEventListener('change', (e) => this.handleFileSelection(e.target.files));
    }

    // Drag and Drop support
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        this.handleFileSelection(e.dataTransfer.files);
      }
    });
  }

  async handleFileSelection(files) {
    if (!files || files.length === 0) return;

    for (const file of files) {
      // Create a temporary loading pill
      const tempId = `temp-${Date.now()}`;
      this.renderPill({
        id: tempId,
        filename: file.name,
        isLoading: true
      });

      try {
        const result = await api.uploadFile(file);
        if (result.success && result.file) {
          // Replace temp pill
          this.removePill(tempId);
          this.attachedFiles.push(result.file);
          this.renderPill(result.file);
        }
      } catch (err) {
        console.error('[FILES] Upload failed:', err);
        this.removePill(tempId);
        window.showToast?.(`Failed to parse ${file.name}: ${err.message}`, 'error');
      }
    }

    // Reset file input value
    if (this.fileInput) this.fileInput.value = '';
    this.updateVisibility();
  }

  renderPill(file) {
    if (!this.pillsContainer) return;

    const pill = document.createElement('div');
    pill.className = 'file-pill';
    pill.id = `pill-${file.id}`;

    const icon = file.isImage ? 'image' : (file.extension === 'pdf' ? 'file-text' : 'code');
    const loadingHtml = file.isLoading ? '<span class="pulse-dot"></span>' : `<i data-lucide="${icon}" class="icon-xs"></i>`;

    pill.innerHTML = `
      ${loadingHtml}
      <span class="pill-name">${file.filename}</span>
      ${!file.isLoading ? `<button class="btn-remove-pill" data-id="${file.id}"><i data-lucide="x" class="icon-xs"></i></button>` : ''}
    `;

    // Add remove event
    const removeBtn = pill.querySelector('.btn-remove-pill');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        this.removeFile(file.id);
      });
    }

    this.pillsContainer.appendChild(pill);
    if (window.lucide) window.lucide.createIcons();
    this.updateVisibility();
  }

  removeFile(fileId) {
    this.attachedFiles = this.attachedFiles.filter(f => f.id !== fileId);
    this.removePill(fileId);
    this.updateVisibility();
  }

  removePill(fileId) {
    const el = document.getElementById(`pill-${fileId}`);
    if (el) el.remove();
  }

  clearFiles() {
    this.attachedFiles = [];
    if (this.pillsContainer) this.pillsContainer.innerHTML = '';
    this.updateVisibility();
  }

  updateVisibility() {
    if (!this.pillsContainer) return;
    if (this.attachedFiles.length > 0 || this.pillsContainer.children.length > 0) {
      this.pillsContainer.classList.remove('hidden');
    } else {
      this.pillsContainer.classList.add('hidden');
    }
  }

  getAttachedFiles() {
    return this.attachedFiles;
  }
}

export const fileManager = new FileManager();
