import { api } from './api.js';

class SidebarManager {
  constructor() {
    this.sidebar = document.getElementById('sidebar');
    this.pinnedList = document.getElementById('pinnedList');
    this.recentList = document.getElementById('recentList');
    this.pinnedSection = document.getElementById('pinnedSection');
    this.searchInput = document.getElementById('threadSearchInput');
    this.clearSearchBtn = document.getElementById('clearSearchBtn');

    this.threads = [];
    this.initEvents();
  }

  initEvents() {
    // Sidebar Collapse Toggle
    document.getElementById('sidebarToggleBtn')?.addEventListener('click', () => {
      this.sidebar?.classList.toggle('collapsed');
    });

    document.getElementById('mobileSidebarToggle')?.addEventListener('click', () => {
      this.sidebar?.classList.toggle('collapsed');
    });

    // New Chat Button
    document.getElementById('newChatBtn')?.addEventListener('click', () => {
      window.startNewChat?.();
    });

    // Search input
    this.searchInput?.addEventListener('input', (e) => {
      this.filterThreads(e.target.value.trim().toLowerCase());
      if (this.clearSearchBtn) {
        if (e.target.value.trim()) {
          this.clearSearchBtn.classList.remove('hidden');
        } else {
          this.clearSearchBtn.classList.add('hidden');
        }
      }
    });

    this.clearSearchBtn?.addEventListener('click', () => {
      if (this.searchInput) this.searchInput.value = '';
      this.clearSearchBtn?.classList.add('hidden');
      this.renderThreads(this.threads);
    });
  }

  async loadThreads() {
    try {
      const res = await api.getThreads();
      if (res.success) {
        this.threads = res.threads || [];
        this.renderThreads(this.threads);
      }
    } catch (err) {
      console.warn('[SIDEBAR] Failed to fetch threads:', err);
    }
  }

  renderThreads(threadsToRender) {
    if (!this.pinnedList || !this.recentList) return;

    const pinned = threadsToRender.filter(t => t.isPinned);
    const recent = threadsToRender.filter(t => !t.isPinned);

    // Pinned Section Visibility
    if (pinned.length > 0) {
      this.pinnedSection?.classList.remove('hidden');
      this.pinnedList.innerHTML = pinned.map(t => this.createThreadHTML(t)).join('');
    } else {
      this.pinnedSection?.classList.add('hidden');
      this.pinnedList.innerHTML = '';
    }

    // Recent Section
    if (recent.length > 0) {
      this.recentList.innerHTML = recent.map(t => this.createThreadHTML(t)).join('');
    } else {
      this.recentList.innerHTML = `<div class="thread-empty-hint" style="font-size: 11px; color: var(--text-muted); padding: 8px;">No conversations found</div>`;
    }

    this.attachThreadEvents();
    if (window.lucide) window.lucide.createIcons();
  }

  createThreadHTML(thread) {
    const isActive = thread.id === window.activeThreadId;
    return `
      <div class="thread-item ${isActive ? 'active' : ''}" data-id="${thread.id}">
        <span class="thread-item-title" title="${thread.title}">${thread.title}</span>
        <div class="thread-item-actions">
          <button class="thread-action-btn btn-pin" title="${thread.isPinned ? 'Unpin' : 'Pin'}" data-id="${thread.id}">
            <i data-lucide="${thread.isPinned ? 'pin-off' : 'pin'}" class="icon-xs"></i>
          </button>
          <button class="thread-action-btn btn-rename" title="Rename" data-id="${thread.id}">
            <i data-lucide="edit-2" class="icon-xs"></i>
          </button>
          <button class="thread-action-btn btn-delete" title="Delete" data-id="${thread.id}">
            <i data-lucide="trash" class="icon-xs"></i>
          </button>
        </div>
      </div>
    `;
  }

  attachThreadEvents() {
    document.querySelectorAll('.thread-item').forEach(item => {
      item.addEventListener('click', (e) => {
        // Prevent click if clicking actions
        if (e.target.closest('.thread-item-actions')) return;
        const threadId = item.getAttribute('data-id');
        window.loadThreadConversation?.(threadId);
      });
    });

    // Pin
    document.querySelectorAll('.btn-pin').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const tId = btn.getAttribute('data-id');
        await api.togglePin(tId);
        await this.loadThreads();
      });
    });

    // Rename
    document.querySelectorAll('.btn-rename').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const tId = btn.getAttribute('data-id');
        const currentTitle = btn.closest('.thread-item')?.querySelector('.thread-item-title')?.textContent || '';
        const newTitle = prompt('Rename conversation:', currentTitle);
        if (newTitle && newTitle.trim() && newTitle !== currentTitle) {
          await api.updateThreadTitle(tId, newTitle.trim());
          if (window.activeThreadId === tId) {
            const activeTitleEl = document.getElementById('activeThreadTitle');
            if (activeTitleEl) activeTitleEl.textContent = newTitle.trim();
          }
          await this.loadThreads();
        }
      });
    });

    // Delete
    document.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const tId = btn.getAttribute('data-id');
        if (confirm('Delete this conversation?')) {
          await api.deleteThread(tId);
          if (window.activeThreadId === tId) {
            window.startNewChat?.();
          } else {
            await this.loadThreads();
          }
        }
      });
    });
  }

  filterThreads(query) {
    if (!query) {
      this.renderThreads(this.threads);
      return;
    }
    const filtered = this.threads.filter(t => t.title.toLowerCase().includes(query));
    this.renderThreads(filtered);
  }
}

export const sidebarManager = new SidebarManager();
