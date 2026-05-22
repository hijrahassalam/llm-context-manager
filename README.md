# 🔧 llm-context-manager

**Prevent context window overflow in LLM applications. Zero dependencies.**

[![npm](https://img.shields.io/npm/v/llm-context-manager?color=blue)](https://www.npmjs.com/package/llm-context-manager)
[![license](https://img.shields.io/npm/l/llm-context-manager?color=green)](LICENSE)
[![node](https://img.shields.io/node/v/llm-context-manager)](package.json)
[![zero deps](https://img.shields.io/dependencies-0-brightgreen)](package.json)

Sliding window, compaction, and smart truncation for LLM conversations. Works with MiMo, OpenAI, Anthropic, DeepSeek, or any OpenAI-compatible provider. Pure ESM, Node.js 18+, nothing extra.

---

## ⚠️ Real-World Pitfall

> **An agent conversation hit 128K tokens and crashed. MiMo silently truncated the system prompt. OpenAI dropped the oldest messages. Anthropic threw a hard error. Three failure modes, one fix.**
>
> Every LLM provider handles context overflow differently. MiMo silently cuts from the middle — your system prompt vanishes mid-conversation. OpenAI drops oldest messages without warning. Anthropic throws a hard 400 error. Your code works with one provider and breaks with another. Always manage context *before* sending to the API, not after.

---

## ✨ Features

- **Sliding Window** — Drop oldest messages when approaching token limit
- **Compaction** — Replace old messages with summary placeholder
- **Smart Truncation** — Combined: preserve system + compact middle + keep recent
- **Token Estimation** — Heuristic tokenizer (~95% accuracy, no tiktoken needed)
- **Middleware** — Express/Connect middleware for automatic context management
- **Custom Summarizer** — Plug in your own summarization function
- **CLI** — `llm-ctx analyze`, `llm-ctx manage`, `llm-ctx demo`
- **Zero Dependencies** — Pure ESM, Node.js 18+, nothing extra

---

## 🚀 Quick Start

### 1. Install

```bash
npm install llm-context-manager
```

### 2. Basic Usage

```javascript
import { createContextManager } from 'llm-context-manager';

const ctx = createContextManager({
  maxTokens: 128000,      // Token budget (default: 128K)
  strategy: 'smart',       // 'smart' | 'sliding-window' | 'compact'
  keepRecent: 10,          // Always keep last N messages
});

// Set system message (always preserved)
ctx.setSystem('You are a helpful coding assistant.');

// Add messages
ctx.add({ role: 'user', content: 'How do I sort an array?' });
ctx.add({ role: 'assistant', content: 'Use Array.sort() with a comparator.' });
// ... more messages ...

// Get managed context (auto-trimmed if over budget)
const messages = ctx.getContext();

// Check stats
console.log(ctx.getStats());
// { totalTokens: 1234, maxTokens: 128000, messageCount: 5,
//   utilizationPercent: 1, isOverBudget: false }
```

### 3. With MiMo

```javascript
import { createContextManager } from 'llm-context-manager';

const ctx = createContextManager({
  maxTokens: 32000,  // mimo-v2.5 context window
  strategy: 'smart',
});

ctx.setSystem('You are a helpful assistant.');
// ... add conversation messages ...

const messages = ctx.getContext();

// Send to MiMo API
const response = await fetch('https://api.xiaomimimo.com/v1/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model: 'mimo-v2.5',
    messages,  // Already managed to fit in context!
  }),
});
```

---

## 📦 Architecture

```
User messages → ContextManager → Strategy Selection → Managed Context → LLM API
                      ↓
              ┌───────┴───────┐
              │   Tokenizer   │  Estimates tokens without tiktoken
              └───────────────┘
                      ↓
         ┌────────────┼────────────┐
         ↓            ↓            ↓
   ┌──────────┐ ┌──────────┐ ┌──────────┐
   │ Sliding  │ │ Compact  │ │  Smart   │
   │ Window   │ │ Messages │ │ Truncate │
   └──────────┘ └──────────┘ └──────────┘
         ↓            ↓            ↓
         └────────────┼────────────┘
                      ↓
              Managed messages that
              fit within token budget
```

---

## 🖥️ CLI Reference

```bash
# Analyze a conversation file
llm-ctx analyze conversation.json

# Manage context to fit in budget
llm-ctx manage conversation.json --max-tokens 4000 --strategy sliding-window

# Run interactive demo
llm-ctx demo

# Show help
llm-ctx help
```

### File Format

The CLI accepts JSON files in two formats:

```json
// Array format
[
  { "role": "system", "content": "You are helpful." },
  { "role": "user", "content": "Hello" }
]

// Object format
{
  "messages": [
    { "role": "system", "content": "You are helpful." },
    { "role": "user", "content": "Hello" }
  ]
}
```

---

## 📚 API Reference

### `createContextManager(config)`

Factory function. Returns a `ContextManager` instance.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `maxTokens` | `number` | `128000` | Maximum token budget |
| `strategy` | `string` | `'smart'` | `'smart'`, `'sliding-window'`, or `'compact'` |
| `keepRecent` | `number` | `10` | Recent messages to always keep |
| `summarizer` | `Function` | `null` | Custom `(messages) => string` summarizer |

### `ctx.setSystem(content)`

Set or replace the system message. Always preserved through management.

### `ctx.add(message)`

Add a message `{ role, content }` to the conversation.

### `ctx.addMany(messages)`

Add multiple messages at once.

### `ctx.getContext()`

Returns managed context array. Auto-applies strategy if over budget.

### `ctx.getStats()`

Returns `{ totalTokens, maxTokens, messageCount, utilizationPercent, isOverBudget }`.

### `ctx.wouldExceed(message)`

Check if adding a message would exceed the budget. Returns `boolean`.

### `ctx.clear()`

Clear all messages including system.

### Standalone Functions

```javascript
import {
  estimateTokens,
  estimateMessagesTokens,
  slidingWindow,
  compactMessages,
  smartTruncate,
} from 'llm-context-manager';

// Token estimation
estimateTokens('Hello world');           // → ~3
estimateMessagesTokens([{ role: 'user', content: 'Hi' }]);  // ~6

// Direct strategy use
const managed = slidingWindow(messages, { maxTokens: 4000 });
const compacted = compactMessages(messages, { keepRecent: 10 });
const smart = smartTruncate(messages, { maxTokens: 4000 });
```

---

## 🔌 Express Middleware

```javascript
import express from 'express';
import { createContextMiddleware } from 'llm-context-manager/middleware';

const app = express();
app.use(express.json());

// Auto-manage context for all /chat requests
app.use('/chat', createContextMiddleware({
  maxTokens: 128000,
  strategy: 'smart',
}));

app.post('/chat', (req, res) => {
  // req.messages is already managed to fit in context
  // req.contextStats has token usage info
  console.log(req.contextStats);
  // { totalTokens: 5000, maxTokens: 128000, utilizationPercent: 4, ... }

  const response = await callLLM(req.messages);
  res.json({ reply: response });
});
```

---

## ⚠️ Pitfalls & Lessons Learned

### 1. Token estimation is approximate (~95%)

The heuristic tokenizer doesn't use tiktoken. For English text, accuracy is ~95%. For CJK or code-heavy content, expect ~90%. If you need exact counts, use tiktoken separately and pass the count via a custom middleware.

```javascript
// ❌ Don't rely on exact token counts
if (stats.totalTokens === 128000) { /* this may never trigger */ }

// ✅ Use a safety margin
if (stats.utilizationPercent > 90) { /* start managing */ }
```

### 2. System message must be set before getContext()

The system message is always preserved. But if you call `add()` before `setSystem()`, the system message won't be in the returned context.

```javascript
// ❌ Wrong order
ctx.add({ role: 'user', content: 'Hello' });
ctx.setSystem('You are helpful.');  // Set after add — works, but be consistent

// ✅ Set system first
ctx.setSystem('You are helpful.');
ctx.add({ role: 'user', content: 'Hello' });
```

### 3. MiMo thinking models use more tokens

MiMo's thinking models (mimo-v2.5-pro) use ~10x more tokens for reasoning. Your `maxTokens` should account for this — set it lower than the model's actual limit to leave room for thinking tokens.

```javascript
// ❌ Using full context window for thinking model
const ctx = createContextManager({ maxTokens: 128000 });

// ✅ Leave room for thinking tokens
const ctx = createContextManager({ maxTokens: 64000 });
```

### 4. Custom summarizer should be fast

The summarizer function runs synchronously during `getContext()`. If you use an LLM call for summarization, make it async and pre-summarize before adding messages.

---

## 📄 License

MIT — [Hijrah Assalam](LICENSE)
