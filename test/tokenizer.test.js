import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { estimateTokens, estimateMessagesTokens } from '../src/tokenizer.js';

describe('estimateTokens', () => {
  it('estimates plain English text', () => {
    const text = 'Hello, how are you today?';
    const tokens = estimateTokens(text);
    assert.ok(tokens >= 4 && tokens <= 12, `Expected 4-12, got ${tokens}`);
  });

  it('returns 0 for empty string', () => {
    assert.equal(estimateTokens(''), 0);
  });

  it('returns 0 for null/undefined', () => {
    assert.equal(estimateTokens(null), 0);
    assert.equal(estimateTokens(undefined), 0);
  });

  it('handles code-heavy content', () => {
    const code = 'const x = { foo: "bar", baz: 123 };';
    const tokens = estimateTokens(code);
    assert.ok(tokens > 5, `Expected >5 for code, got ${tokens}`);
  });

  it('handles CJK characters', () => {
    const text = '你好世界这是一个测试';
    const tokens = estimateTokens(text);
    assert.ok(tokens >= 10 && tokens <= 25, `Expected 10-25, got ${tokens}`);
  });

  it('handles mixed English and CJK', () => {
    const text = 'Hello 你好 world 世界';
    const tokens = estimateTokens(text);
    assert.ok(tokens >= 5, `Expected >=5, got ${tokens}`);
  });

  it('handles emoji', () => {
    const text = 'Hello 🎉🌍';
    const tokens = estimateTokens(text);
    assert.ok(tokens >= 3, `Expected >=3, got ${tokens}`);
  });
});

describe('estimateMessagesTokens', () => {
  it('adds overhead per message', () => {
    const messages = [
      { role: 'system', content: 'You are helpful.' },
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there!' },
    ];
    const tokens = estimateMessagesTokens(messages);
    const contentOnly = estimateTokens('You are helpful.HelloHi there!');
    assert.ok(tokens > contentOnly, `Messages (${tokens}) should exceed content-only (${contentOnly})`);
  });

  it('returns 0 for empty array', () => {
    assert.equal(estimateMessagesTokens([]), 0);
  });

  it('returns 0 for null', () => {
    assert.equal(estimateMessagesTokens(null), 0);
  });

  it('handles messages with tool_calls', () => {
    const messages = [
      { role: 'assistant', content: '', tool_calls: [{ function: { name: 'search', arguments: '{"q":"test"}' } }] },
    ];
    const tokens = estimateMessagesTokens(messages);
    assert.ok(tokens > 5, `Expected >5 for tool_calls, got ${tokens}`);
  });
});
