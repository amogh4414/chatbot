import { memoryService } from '../services/memoryService.js';

export const getThreads = (req, res) => {
  const threads = memoryService.getAllThreads();
  res.json({ success: true, threads });
};

export const getThreadDetails = (req, res) => {
  const { threadId } = req.params;
  const thread = memoryService.getThread(threadId);
  res.json({ success: true, thread });
};

export const updateThread = (req, res) => {
  const { threadId } = req.params;
  const { title } = req.body;
  const updated = memoryService.updateThreadTitle(threadId, title);
  res.json({ success: true, thread: updated });
};

export const togglePin = (req, res) => {
  const { threadId } = req.params;
  const updated = memoryService.togglePinThread(threadId);
  res.json({ success: true, thread: updated });
};

export const deleteThread = (req, res) => {
  const { threadId } = req.params;
  const success = memoryService.deleteThread(threadId);
  res.json({ success });
};

export const exportThread = (req, res) => {
  const { threadId } = req.params;
  const { format = 'markdown' } = req.query;
  const content = memoryService.exportThread(threadId, format);
  
  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${threadId}.json"`);
  } else if (format === 'text') {
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Content-Disposition', `attachment; filename="${threadId}.txt"`);
  } else {
    res.setHeader('Content-Type', 'text/markdown');
    res.setHeader('Content-Disposition', `attachment; filename="${threadId}.md"`);
  }
  
  res.send(content);
};
