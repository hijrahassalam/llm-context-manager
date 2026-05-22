import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ContextManager } from '../src/manager.js';

describe('ContextManager', () => {
  it('adds and retrieves messages', () => {
    const mgr = new ContextManager({ maxTokens: 10000 });
    mgr.add({ role: 'user', content: 'Hello' });
    mgr.add({ role: 'assistant', content: 'Hi there!' });
    const ctx = mgr.getContext();
    assert.equal(ctx.length, 2);
  });

  it('auto-manages context when approaching limit', () => {
    const mgr = new ContextManager({ maxTokens: 200, strategy: 'sliding-window' });
    for (let i = 0; i < 50; i++) {
      mgr.add({ role: i % 2 === 0 ? 'user' : 'assistant', content: `Message ${i} with some content for testing.` });
    }
    const ctx = mgr.getContext();
    assert.ok(ctx.length < 50, `Expected managed context <50, got ${ctx.length}`);
  });

  it('always preserves system message', () => {
    const mgr = new ContextManager({ maxTokens: 100 });
    mgr.setSystem('You are a helpful assistant with detailed instructions for the conversation.');
    for (let i = 0; i < 30; i++) {
      mgr.add({ role: i % 2 === 0 ? 'user' : 'assistant', content: `Msg ${i}: ${'x '.repeat(10)}` });
    }
    const ctx = mgr.getContext();
    assert.equal(ctx[0].role, 'system');
    assert.ok(ctx[0].content.includes('helpful assistant'));
  });

  it('reports token usage stats', () => {
    const mgr = new ContextManager({ maxTokens: 10000 });
    mgr.add({ role: 'user', content: 'Hello world' });
    const stats = mgr.getStats();
    assert.ok(stats.totalTokens > 0);
    assert.equal(stats.messageCount, 1);
    assert.equal(stats.maxTokens, 10000);
    assert.ok(typeof stats.utilizationPercent === 'number');
    assert.equal(stats.isOverBudget, false);
  });

  it('detects over-budget state', () => {
    const mgr = new ContextManager({ maxTokens: 10 });
    mgr.add({ role: 'user', content: 'This is a very long message that should definitely push us way over the tiny budget limit we have set for this particular test case because it contains many words and characters.' });
    const stats = mgr.getStats();
    assert.equal(stats.isOverBudget, true);
  });

  it('clears all messages', () => {
    const mgr = new ContextManager({ maxTokens: 10000 });
    mgr.add({ role: 'user', content: 'Hello' });
    mgr.clear();
    assert.equal(mgr.getContext().length, 0);
  });

  it('supports custom summarizer function', () => {
    const mgr = new ContextManager({
      maxTokens: 200,
      strategy: 'compact',
      keepRecent: 5,
      summarizer: (msgs) => `Summary of ${msgs.length} messages`,
    });
    for (let i = 0; i < 30; i++) {
      mgr.add({ role: i % 2 === 0 ? 'user' : 'assistant', content: `Msg ${i} with some content for testing.` });
    }
    const ctx = mgr.getContext();
    assert.ok(ctx.length < 30);
    const summaryMsg = ctx.find(m => m.content.includes('Summary of'));
    assert.ok(summaryMsg, 'Should contain summary message');
  });

  it('addMany adds multiple messages', () => {
    const mgr = new ContextManager({ maxTokens: 10000 });
    mgr.addMany([
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi' },
      { role: 'user', content: 'How are you?' },
    ]);
    assert.equal(mgr.getStats().messageCount, 3);
  });

  it('wouldExceed checks before adding', () => {
    const mgr = new ContextManager({ maxTokens: 10 });
    assert.equal(mgr.wouldExceed({ role: 'user', content: 'Hi' }), false);
    assert.equal(mgr.wouldExceed({ role: 'user', content: 'This is a very long message that would definitely exceed the tiny budget we have set for this particular test case because it contains many words and characters.' }), true);
  });

  it('supports different strategies', () => {
    for (const strategy of ['smart', 'sliding-window', 'compact']) {
      const mgr = new ContextManager({ maxTokens: 200, strategy });
      for (let i = 0; i < 30; i++) {
        mgr.add({ role: i % 2 === 0 ? 'user' : 'assistant', content: `Msg ${i}: ${'word '.repeat(10)}` });
      }
      const ctx = mgr.getContext();
      assert.ok(ctx.length < 30, `Strategy ${strategy} should reduce messages`);
    }
  });
});
