import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryService } from '../../backend/services/memoryService.js';
import { parseFileContent } from '../../backend/services/fileParserService.js';

test('MemoryService should manage threads and sliding window context', () => {
  const threadId = 'test-thread-1';
  const thread = memoryService.getThread(threadId);
  assert.equal(thread.id, threadId);
  assert.equal(thread.messages.length, 0);

  // Add user message
  const userMsg = memoryService.addMessage(threadId, {
    role: 'user',
    content: 'Hello Pulse AI'
  });
  assert.equal(userMsg.role, 'user');
  assert.equal(thread.messages.length, 1);

  // Sliding context payload check
  const payload = memoryService.buildContextPayload(threadId, 'You are a test assistant', [], 'How are you?');
  assert.equal(payload[0].role, 'system');
  assert.equal(payload[1].role, 'user');
  assert.equal(payload[2].role, 'user');
});

test('FileParserService should extract text from code/text buffer', async () => {
  const fakeFile = {
    originalname: 'test.js',
    mimetype: 'text/javascript',
    buffer: Buffer.from('const x = 42; console.log(x);'),
    size: 30
  };

  const parsed = await parseFileContent(fakeFile);
  assert.equal(parsed.filename, 'test.js');
  assert.match(parsed.extractedText, /const x = 42/);
  assert.equal(parsed.isImage, false);
});
