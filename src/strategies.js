/**
 * llm-context-manager — Context management strategies.
 *
 * Three strategies for fitting messages within a token budget:
 * - slidingWindow: drop oldest non-system messages
 * - compactMessages: replace old messages with summary placeholder
 * - smartTruncate: combined approach (keep system + compact middle + keep recent)
 */

import { estimateMessagesTokens, estimateTokens } from './tokenizer.js';

/**
 * Sliding window: keep newest messages that fit within token budget.
 * Always preserves system messages.
 *
 * @param {Array} messages
 * @param {Object} opts
 * @param {number} opts.maxTokens - Token budget
 * @returns {Array}
 */
export function slidingWindow(messages, opts = {}) {
  const { maxTokens = 128000 } = opts;
  if (!messages || messages.length === 0) return [];

  // Separate system messages from conversation
  const systemMsgs = messages.filter(m => m.role === 'system');
  const convMsgs = messages.filter(m => m.role !== 'system');

  const systemTokens = estimateMessagesTokens(systemMsgs);
  const availableTokens = maxTokens - systemTokens;

  if (availableTokens <= 0) return systemMsgs;

  // Walk backwards from newest, accumulate until budget
  let tokenBudget = 0;
  let keepFrom = convMsgs.length;

  for (let i = convMsgs.length - 1; i >= 0; i--) {
    const msgTokens = estimateMessagesTokens([convMsgs[i]]);
    if (tokenBudget + msgTokens > availableTokens) break;
    tokenBudget += msgTokens;
    keepFrom = i;
  }

  return [...systemMsgs, ...convMsgs.slice(keepFrom)];
}

/**
 * Compact messages: replace old messages with a summary placeholder,
 * keeping the most recent N messages intact.
 *
 * @param {Array} messages
 * @param {Object} opts
 * @param {number} opts.keepRecent - Number of recent messages to keep (default: 10)
 * @param {Function} opts.summarizer - Custom function(oldMessages) => summary string
 * @returns {Array}
 */
export function compactMessages(messages, opts = {}) {
  const { keepRecent = 10, summarizer = null } = opts;
  if (!messages || messages.length === 0) return [];

  const systemMsgs = messages.filter(m => m.role === 'system');
  const convMsgs = messages.filter(m => m.role !== 'system');

  // If conversation is short enough, return as-is
  if (convMsgs.length <= keepRecent) return messages;

  const oldMsgs = convMsgs.slice(0, convMsgs.length - keepRecent);
  const recentMsgs = convMsgs.slice(convMsgs.length - keepRecent);

  // Generate summary
  let summaryContent;
  if (summarizer) {
    summaryContent = summarizer(oldMsgs);
  } else {
    const topics = new Set();
    for (const msg of oldMsgs) {
      if (msg.content && msg.role === 'user') {
        const words = msg.content.split(/\s+/).slice(0, 5).join(' ');
        if (words.length > 3) topics.add(words);
      }
    }
    const topicList = topics.size > 0
      ? ` Topics discussed: ${[...topics].slice(0, 5).join(', ')}.`
      : '';
    summaryContent = `[Context compacted: ${oldMsgs.length} previous messages summarized to save tokens.]${topicList}`;
  }

  const summaryMsg = { role: 'system', content: summaryContent };

  return [...systemMsgs, summaryMsg, ...recentMsgs];
}

/**
 * Smart truncation: combined strategy that preserves system messages,
 * compacts the middle, and keeps recent messages.
 *
 * @param {Array} messages
 * @param {Object} opts
 * @param {number} opts.maxTokens - Token budget
 * @param {number} opts.keepRecent - Min recent messages to preserve (default: 6)
 * @param {Function} opts.summarizer - Custom summarizer function
 * @returns {Array}
 */
export function smartTruncate(messages, opts = {}) {
  const { maxTokens = 128000, keepRecent = 6, summarizer = null } = opts;
  if (!messages || messages.length === 0) return [];

  const systemMsgs = messages.filter(m => m.role === 'system');
  const convMsgs = messages.filter(m => m.role !== 'system');

  // If already within budget, return as-is
  const totalTokens = estimateMessagesTokens(messages);
  if (totalTokens <= maxTokens) return messages;

  const systemTokens = estimateMessagesTokens(systemMsgs);
  const availableTokens = maxTokens - systemTokens;

  if (availableTokens <= 0) return systemMsgs;

  // Step 1: Always keep the last `keepRecent` messages
  const recentMsgs = convMsgs.slice(-keepRecent);
  const recentTokens = estimateMessagesTokens(recentMsgs);

  if (recentTokens > availableTokens) {
    // Even recent messages exceed budget — use sliding window as fallback
    return slidingWindow(messages, opts);
  }

  // Step 2: Try to keep as many older messages as possible
  const oldMsgs = convMsgs.slice(0, convMsgs.length - keepRecent);
  const remainingBudget = availableTokens - recentTokens;

  // Walk backwards through old messages, keep what fits
  let keepOldFrom = oldMsgs.length;
  let oldTokenBudget = 0;
  for (let i = oldMsgs.length - 1; i >= 0; i--) {
    const msgTokens = estimateMessagesTokens([oldMsgs[i]]);
    if (oldTokenBudget + msgTokens > remainingBudget) break;
    oldTokenBudget += msgTokens;
    keepOldFrom = i;
  }

  const keptOld = oldMsgs.slice(keepOldFrom);
  const compacted = oldMsgs.slice(0, keepOldFrom);

  // Step 3: If we dropped old messages, add a summary
  if (compacted.length > 0) {
    let summaryContent;
    if (summarizer) {
      summaryContent = summarizer(compacted);
    } else {
      summaryContent = `[Context compacted: ${compacted.length} earlier messages summarized.]`;
    }
    const summaryMsg = { role: 'system', content: summaryContent };
    return [...systemMsgs, summaryMsg, ...keptOld, ...recentMsgs];
  }

  return [...systemMsgs, ...keptOld, ...recentMsgs];
}
