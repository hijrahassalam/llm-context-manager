/**
 * llm-context-manager — Main entry point
 *
 * Prevent context window overflow in LLM applications.
 * Zero dependencies. Works with any OpenAI-compatible provider.
 *
 * Usage:
 *   import { createContextManager } from 'llm-context-manager';
 *
 *   const ctx = createContextManager({ maxTokens: 128000 });
 *   ctx.setSystem('You are helpful.');
 *   ctx.add({ role: 'user', content: 'Hello' });
 *   const managed = ctx.getContext();
 */

import { ContextManager } from './manager.js';
import { estimateTokens, estimateMessagesTokens } from './tokenizer.js';
import { slidingWindow, compactMessages, smartTruncate } from './strategies.js';

/**
 * Create a context manager instance.
 *
 * @param {Object} config
 * @param {number} [config.maxTokens=128000] - Maximum token budget
 * @param {string} [config.strategy='smart'] - 'smart' | 'sliding-window' | 'compact'
 * @param {number} [config.keepRecent=10] - Recent messages to always keep
 * @param {Function} [config.summarizer] - Custom function(messages) => summary string
 * @returns {ContextManager}
 */
export function createContextManager(config = {}) {
  return new ContextManager(config);
}

export { ContextManager } from './manager.js';
export { estimateTokens, estimateMessagesTokens } from './tokenizer.js';
export { slidingWindow, compactMessages, smartTruncate } from './strategies.js';
