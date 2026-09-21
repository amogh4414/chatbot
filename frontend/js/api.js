/**
 * Pulse AI — API Service Client
 */
const API_BASE = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
  ? ''
  : '';

export const api = {
  // Fetch Backend Config & Models
  async getConfig() {
    const res = await fetch(`${API_BASE}/api/chat/config`);
    if (!res.ok) throw new Error('Failed to fetch config');
    return res.json();
  },

  // Health Check
  async checkHealth() {
    const res = await fetch(`${API_BASE}/api/health`);
    if (!res.ok) throw new Error('Backend offline');
    return res.json();
  },

  // Upload and Parse Document / Code / Image
  async uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${API_BASE}/api/files/upload`, {
      method: 'POST',
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'File parsing failed');
    }
    return res.json();
  },

  // Thread Operations
  async getThreads() {
    const res = await fetch(`${API_BASE}/api/threads`);
    if (!res.ok) throw new Error('Failed to fetch threads');
    return res.json();
  },

  async getThreadDetails(threadId) {
    const res = await fetch(`${API_BASE}/api/threads/${threadId}`);
    if (!res.ok) throw new Error('Failed to fetch thread details');
    return res.json();
  },

  async updateThreadTitle(threadId, title) {
    const res = await fetch(`${API_BASE}/api/threads/${threadId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title })
    });
    return res.json();
  },

  async togglePin(threadId) {
    const res = await fetch(`${API_BASE}/api/threads/${threadId}/pin`, {
      method: 'POST'
    });
    return res.json();
  },

  async deleteThread(threadId) {
    const res = await fetch(`${API_BASE}/api/threads/${threadId}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  // Export Thread
  getExportUrl(threadId, format = 'markdown') {
    return `${API_BASE}/api/threads/${threadId}/export?format=${format}`;
  }
};
