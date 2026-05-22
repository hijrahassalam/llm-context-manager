import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { slidingWindow, compactMessages, smartTruncate } from '../src/strategies.js';

describe('slidingWindow', () => {
  it('keeps messages within token budget', () => {
    const messages = Array.from({ length: 50 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i} with some content here for testing.`,
    }));
    const result = slidingWindow(messages, { maxTokens: 200 });
    assert.ok(result.length < 50, `Expected <50 messages, got ${result.length}`);
    assert.ok(result.length > 0, 'Should keep at least some messages');
  });

  it('always preserves system messages', () => {
    const messages = [
      { role: 'system', content: 'You are a helpful assistant with a very long system prompt that takes many tokens to represent in the context window.' },
      ...Array.from({ length: 20 }, (_, i) => ({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i} with some filler content to increase token count significantly.`,
      })),
    ];
    const result = slidingWindow(messages, { maxTokens: 100 });
    assert.equal(result[0].role, 'system');
    assert.ok(result[0].content.includes('helpful assistant'));
  });

  it('returns all messages if within budget', () => {
    const messages = [
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
    ];
    const result = slidingWindow(messages, { maxTokens: 10000 });
    assert.equal(result.length, 2);
  });

  it('returns empty array for null input', () => {
    assert.deepEqual(slidingWindow(null, { maxTokens: 100 }), []);
  });

  it('returns empty array for empty input', () => {
    assert.deepEqual(slidingWindow([], { maxTokens: 100 }), []);
  });
});

describe('compactMessages', () => {
  it('replaces old messages with a summary placeholder', () => {
    const messages = Array.from({ length: 30 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message number ${i} about topic ${i % 3} with some content.`,
    }));
    const result = compactMessages(messages, { keepRecent: 10 });
    // summary + last 10
    assert.ok(result.length <= 11, `Expected <=11, got ${result.length}`);
    assert.equal(result[0].role, 'system');
    assert.ok(result[0].content.includes('compacted') || result[0].content.includes('previous'));
  });

  it('does nothing if messages are fewer than keepRecent', () => {
    const messages = [
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi' },
    ];
    const result = compactMessages(messages, { keepRecent: 10 });
    assert.equal(result.length, 2);
  });

  it('supports custom summarizer', () => {
    const messages = Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}`,
    }));
    const result = compactMessages(messages, {
      keepRecent: 5,
      summarizer: (msgs) => `Custom summary of ${msgs.length} messages`,
    });
    assert.ok(result[0].content.includes('Custom summary'));
  });

  it('returns empty array for null input', () => {
    assert.deepEqual(compactMessages(null), []);
  });
});

describe('smartTruncate', () => {
  it('truncates to fit token budget', () => {
    const messages = Array.from({ length: 100 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}: ${'word '.repeat(20)}`,
    }));
    const result = smartTruncate(messages, { maxTokens: 500 });
    assert.ok(result.length < 100, `Expected <100, got ${result.length}`);
  });

  it('preserves system message and recent messages', () => {
    const messages = [
      { role: 'system', content: 'System prompt' },
      ...Array.from({ length: 50 }, (_, i) => ({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Msg ${i}: ${'x '.repeat(10)}`,
      })),
    ];
    const result = smartTruncate(messages, { maxTokens: 300 });
    assert.equal(result[0].role, 'system');
    assert.equal(result[result.length - 1].content, messages[messages.length - 1].content);
  });

  it('returns all messages if within budget', () => {
    const messages = [
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
    ];
    const result = smartTruncate(messages, { maxTokens: 10000 });
    assert.equal(result.length, 2);
  });

  it('returns empty array for null input', () => {
    assert.deepEqual(smartTruncate(null, { maxTokens: 100 }), []);
  });
});
