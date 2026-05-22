import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createContextMiddleware } from '../src/middleware.js';

describe('createContextMiddleware', () => {
  it('returns a function', () => {
    const mw = createContextMiddleware({ maxTokens: 4000 });
    assert.equal(typeof mw, 'function');
  });

  it('manages context in req.messages', () => {
    const mw = createContextMiddleware({ maxTokens: 200 });
    const req = {
      messages: Array.from({ length: 50 }, (_, i) => ({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i} with some filler content here for testing.`,
      })),
    };
    const res = {};
    let nextCalled = false;
    mw(req, res, () => { nextCalled = true; });

    assert.ok(nextCalled);
    assert.ok(req.messages.length < 50, `Expected <50, got ${req.messages.length}`);
  });

  it('attaches stats to req.contextStats', () => {
    const mw = createContextMiddleware({ maxTokens: 10000 });
    const req = { messages: [{ role: 'user', content: 'Hello' }] };
    const res = {};
    mw(req, res, () => {});
    assert.ok(req.contextStats);
    assert.ok(req.contextStats.totalTokens > 0);
  });

  it('handles missing messages gracefully', () => {
    const mw = createContextMiddleware({ maxTokens: 10000 });
    const req = {};
    const res = {};
    let nextCalled = false;
    mw(req, res, () => { nextCalled = true; });
    assert.ok(nextCalled);
    assert.equal(req.messages, undefined);
  });

  it('preserves system messages through middleware', () => {
    const mw = createContextMiddleware({ maxTokens: 100 });
    const req = {
      messages: [
        { role: 'system', content: 'You are a helpful assistant.' },
        ...Array.from({ length: 20 }, (_, i) => ({
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `Message ${i} with lots of content to fill up the context window.`,
        })),
      ],
    };
    const res = {};
    mw(req, res, () => {});
    assert.equal(req.messages[0].role, 'system');
    assert.ok(req.messages[0].content.includes('helpful'));
  });
});
