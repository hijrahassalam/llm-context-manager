/**
 * llm-context-manager — Token estimation without external dependencies.
 *
 * Heuristic: English ~4 chars/token, code ~3.5 chars/token,
 * CJK ~1.5 chars/token. Message overhead: ~4 tokens per message.
 */

/**
 * Estimate token count for a string.
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  if (!text || text.length === 0) return 0;

  let tokenCount = 0;
  let i = 0;

  while (i < text.length) {
    const code = text.charCodeAt(i);

    // CJK Unified Ideographs + common CJK ranges
    if (
      (code >= 0x4E00 && code <= 0x9FFF) ||
      (code >= 0x3400 && code <= 0x4DBF) ||
      (code >= 0xF900 && code <= 0xFAFF) ||
      (code >= 0x3000 && code <= 0x303F)
    ) {
      tokenCount += 1.5;
      i++;
      continue;
    }

    // Emoji (surrogate pairs)
    if (code >= 0xD800 && code <= 0xDBFF) {
      tokenCount += 2;
      i += 2;
      continue;
    }

    // ASCII / Latin — batch consecutive ASCII
    let chunk = '';
    while (i < text.length) {
      const c = text.charCodeAt(i);
      if (c < 0x80) {
        chunk += text[i];
        i++;
      } else {
        break;
      }
    }
    if (chunk.length > 0) {
      const punctuation = (chunk.match(/[^\w\s]/g) || []).length;
      tokenCount += Math.ceil(chunk.length / 4) + punctuation * 0.3;
    }

    // Other non-ASCII (Arabic, Cyrillic, etc.)
    if (i < text.length && text.charCodeAt(i) >= 0x80) {
      tokenCount += 2;
      i++;
    }
  }

  return Math.ceil(tokenCount);
}

/**
 * Estimate total tokens for an array of chat messages.
 * Includes per-message overhead (~4 tokens for role + formatting).
 * @param {Array<{role: string, content: string}>} messages
 * @returns {number}
 */
export function estimateMessagesTokens(messages) {
  if (!messages || messages.length === 0) return 0;

  const OVERHEAD_PER_MESSAGE = 4;
  let total = 0;

  for (const msg of messages) {
    total += OVERHEAD_PER_MESSAGE;
    if (msg.content) {
      total += estimateTokens(msg.content);
    }
    if (msg.tool_calls) {
      for (const tc of msg.tool_calls) {
        total += estimateTokens(JSON.stringify(tc));
      }
    }
  }

  return Math.ceil(total);
}
