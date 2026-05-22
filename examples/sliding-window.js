/**
 * Sliding window — automatically drops old messages
 */
import { createContextManager } from '../src/index.js';

const ctx = createContextManager({
  maxTokens: 300,
  strategy: 'sliding-window',
});

ctx.setSystem('You are a coding assistant.');

// Simulate a long conversation
for (let i = 0; i < 30; i++) {
  ctx.add({
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `Message ${i}: This is a conversation about JavaScript and Node.js development.`,
  });
}

const stats = ctx.getStats();
console.log(`Before management: ${stats.totalTokens} tokens, ${stats.messageCount} messages`);

const managed = ctx.getContext();
console.log(`After management: ${managed.length} messages kept`);

console.log('\nFirst message:', managed[0].content);
console.log('Last message:', managed[managed.length - 1].content);
