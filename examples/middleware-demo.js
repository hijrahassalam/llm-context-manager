/**
 * Middleware demo — Express-compatible context management
 */
import { createContextMiddleware } from '../src/middleware.js';

// Simulate Express middleware chain
const middleware = createContextMiddleware({ maxTokens: 300 });

const req = {
  messages: [
    { role: 'system', content: 'You are a helpful assistant.' },
    ...Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}: discussing software architecture and best practices.`,
    })),
  ],
};

const res = {};

middleware(req, res, () => {
  console.log('Managed messages:', req.messages.length);
  console.log('Context stats:', req.contextStats);
  console.log('First message role:', req.messages[0].role);
  console.log('Last message:', req.messages[req.messages.length - 1].content.slice(0, 50) + '...');
});
