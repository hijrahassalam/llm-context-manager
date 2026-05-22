/**
 * llm-context-manager — Core ContextManager class.
 *
 * Wraps strategies with a clean API for managing LLM conversation context.
 */

import { estimateMessagesTokens } from './tokenizer.js';
import { slidingWindow, compactMessages, smartTruncate } from './strategies.js';

export class ContextManager {
  /**
   * @param {Object} config
   * @param {number} [config.maxTokens=128000] - Maximum token budget
   * @param {string} [config.strategy='smart'] - 'smart' | 'sliding-window' | 'compact'
   * @param {number} [config.keepRecent=10] - Recent messages to always keep
   * @param {Function} [config.summarizer] - Custom summarizer(messages) => string
   */
  constructor(config = {}) {
    this.maxTokens = config.maxTokens || 128000;
    this.strategy = config.strategy || 'smart';
    this.keepRecent = config.keepRecent || 10;
    this.summarizer = config.summarizer || null;
    this.systemMessage = null;
    this.messages = [];
  }

  /**
   * Set or replace the system message.
   * @param {string} content
   */
  setSystem(content) {
    this.systemMessage = { role: 'system', content };
  }

  /**
   * Add a message to the conversation.
   * @param {{role: string, content: string}} message
   */
  add(message) {
    this.messages.push(message);
  }

  /**
   * Add multiple messages at once.
   * @param {Array} messages
   */
  addMany(messages) {
    this.messages.push(...messages);
  }

  /**
   * Clear all messages (including system).
   */
  clear() {
    this.messages = [];
    this.systemMessage = null;
  }

  /**
   * Get the managed context, applying strategy if over budget.
   * @returns {Array}
   */
  getContext() {
    const all = this.systemMessage
      ? [this.systemMessage, ...this.messages]
      : [...this.messages];

    const tokens = estimateMessagesTokens(all);
    if (tokens <= this.maxTokens) return all;

    const opts = {
      maxTokens: this.maxTokens,
      keepRecent: this.keepRecent,
      summarizer: this.summarizer,
    };

    switch (this.strategy) {
      case 'sliding-window':
        return slidingWindow(all, opts);
      case 'compact':
        return compactMessages(all, opts);
      default:
        return smartTruncate(all, opts);
    }
  }

  /**
   * Get token usage statistics.
   * @returns {{totalTokens: number, maxTokens: number, messageCount: number, utilizationPercent: number, isOverBudget: boolean}}
   */
  getStats() {
    const all = this.systemMessage
      ? [this.systemMessage, ...this.messages]
      : [...this.messages];
    const totalTokens = estimateMessagesTokens(all);
    return {
      totalTokens,
      maxTokens: this.maxTokens,
      messageCount: this.messages.length,
      utilizationPercent: Math.round((totalTokens / this.maxTokens) * 100),
      isOverBudget: totalTokens > this.maxTokens,
    };
  }

  /**
   * Check if adding a message would exceed the budget.
   * @param {{role: string, content: string}} message
   * @returns {boolean}
   */
  wouldExceed(message) {
    const all = this.systemMessage
      ? [this.systemMessage, ...this.messages, message]
      : [...this.messages, message];
    return estimateMessagesTokens(all) > this.maxTokens;
  }
}
