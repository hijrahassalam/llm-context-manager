/**
 * Basic usage — createContextManager with default settings
 */
import { createContextManager } from '../src/index.js';

const ctx = createContextManager({ maxTokens: 200 });

ctx.setSystem('You are a helpful assistant.');

ctx.add({ role: 'user', content: 'What is Node.js?' });
ctx.add({ role: 'assistant', content: 'Node.js is a JavaScript runtime built on Chrome V8 engine.' });
ctx.add({ role: 'user', content: 'How do I create a server?' });
ctx.add({ role: 'assistant', content: 'Use the built-in http module: import http from "node:http";' });

console.log('Stats:', ctx.getStats());
console.log('Context:', ctx.getContext());
