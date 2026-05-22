#!/usr/bin/env node

/**
 * llm-ctx — CLI for context window management
 */

import { readFileSync } from 'node:fs';
import { createContextManager, estimateTokens, estimateMessagesTokens } from '../src/index.js';

const [,, cmd, ...args] = process.argv;

function usage() {
  console.log(`
llm-ctx — Context window manager for LLM applications

Usage:
  llm-ctx analyze <file>          Analyze a JSON messages file
  llm-ctx manage <file>           Manage context to fit in budget
  llm-ctx demo                    Run interactive demo
  llm-ctx help                    Show this help

Options:
  --max-tokens <n>                Token budget (default: 128000)
  --strategy <name>               Strategy: smart, sliding-window, compact (default: smart)
  --keep-recent <n>               Recent messages to keep (default: 10)

Examples:
  llm-ctx analyze conversation.json
  llm-ctx manage conversation.json --max-tokens 4000 --strategy sliding-window
  llm-ctx demo
`);
}

function getFlag(name, defaultValue) {
  const idx = args.indexOf(`--${name}`);
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  return defaultValue;
}

function analyze(file) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf-8'));
    const messages = Array.isArray(data) ? data : data.messages || [];
    const totalTokens = estimateMessagesTokens(messages);
    const systemMsgs = messages.filter(m => m.role === 'system');
    const userMsgs = messages.filter(m => m.role === 'user');
    const assistantMsgs = messages.filter(m => m.role === 'assistant');

    console.log(`\n📊 Context Analysis: ${file}`);
    console.log(`${'─'.repeat(40)}`);
    console.log(`  Total messages:     ${messages.length}`);
    console.log(`  System messages:    ${systemMsgs.length}`);
    console.log(`  User messages:      ${userMsgs.length}`);
    console.log(`  Assistant messages: ${assistantMsgs.length}`);
    console.log(`  Estimated tokens:   ${totalTokens.toLocaleString()}`);
    console.log(`  Avg tokens/message: ${Math.round(totalTokens / Math.max(messages.length, 1))}`);
    console.log();
  } catch (err) {
    console.error(`Error reading ${file}: ${err.message}`);
    process.exit(1);
  }
}

function manage(file) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf-8'));
    const messages = Array.isArray(data) ? data : data.messages || [];
    const maxTokens = parseInt(getFlag('max-tokens', '128000'), 10);
    const strategy = getFlag('strategy', 'smart');
    const keepRecent = parseInt(getFlag('keep-recent', '10'), 10);

    const mgr = createContextManager({ maxTokens, strategy, keepRecent });
    for (const msg of messages) {
      if (msg.role === 'system') mgr.setSystem(msg.content);
      else mgr.add(msg);
    }

    const before = mgr.getStats();
    const managed = mgr.getContext();
    const afterTokens = estimateMessagesTokens(managed);

    console.log(`\n🔧 Context Management: ${file}`);
    console.log(`${'─'.repeat(40)}`);
    console.log(`  Strategy:           ${strategy}`);
    console.log(`  Max tokens:         ${maxTokens.toLocaleString()}`);
    console.log(`  Before:             ${before.totalTokens.toLocaleString()} tokens, ${messages.length} messages`);
    console.log(`  After:              ${afterTokens.toLocaleString()} tokens, ${managed.length} messages`);
    console.log(`  Saved:              ${(before.totalTokens - afterTokens).toLocaleString()} tokens`);
    console.log(`  Reduction:          ${Math.round((1 - afterTokens / before.totalTokens) * 100)}%`);
    console.log();
    console.log(JSON.stringify(managed, null, 2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

function demo() {
  console.log(`\n🎯 llm-context-manager Demo\n`);

  const mgr = createContextManager({ maxTokens: 500, strategy: 'smart' });
  mgr.setSystem('You are a helpful coding assistant.');

  const conversation = [
    'How do I sort an array in JavaScript?',
    'You can use Array.sort() with a comparator function.',
    'What about sorting objects by a property?',
    'Use (a, b) => a.prop - b.prop as the comparator.',
    'Can I sort in descending order?',
    'Yes, just reverse the comparator: (a, b) => b.prop - a.prop.',
    'What is the time complexity?',
    'The ECMAScript spec requires O(n log n) average case.',
    'Is it stable?',
    'Modern engines (V8, SpiderMonkey) use TimSort which is stable.',
    'How do I sort a Map?',
    'Convert to array with [...map], sort, then create a new Map.',
    'What about sorting a Set?',
    'Sets are unordered. Convert to array first, then sort.',
    'Can I use localeCompare for string sorting?',
    'Yes! localeCompare handles Unicode correctly.',
    'How do I sort dates?',
    'Subtract dates: new Date(a) - new Date(b).',
    'What about nested sorting?',
    'Chain comparators: compare primary, then secondary if equal.',
    'Thanks for all the help!',
    'You\'re welcome! Happy coding! 🎉',
  ];

  for (let i = 0; i < conversation.length; i++) {
    mgr.add({ role: i % 2 === 0 ? 'user' : 'assistant', content: conversation[i] });
  }

  const stats = mgr.getStats();
  console.log(`  Messages added:     ${conversation.length}`);
  console.log(`  Estimated tokens:   ${stats.totalTokens}`);
  console.log(`  Max tokens:         ${stats.maxTokens}`);
  console.log(`  Utilization:        ${stats.utilizationPercent}%`);
  console.log(`  Over budget:        ${stats.isOverBudget ? 'Yes ⚠️' : 'No ✅'}`);

  const ctx = mgr.getContext();
  console.log(`  Managed messages:   ${ctx.length} (from ${conversation.length + 1})`);
  console.log(`  Strategy used:      smart (system preserved + middle compacted + recent kept)`);
  console.log();

  console.log('  Final context:');
  for (const msg of ctx) {
    const prefix = msg.role === 'system' ? '📋' : msg.role === 'user' ? '👤' : '🤖';
    const content = msg.content.length > 60 ? msg.content.slice(0, 57) + '...' : msg.content;
    console.log(`    ${prefix} ${content}`);
  }
  console.log();
}

// Parse command
switch (cmd) {
  case 'analyze':
    if (!args[0]) { console.error('Usage: llm-ctx analyze <file>'); process.exit(1); }
    analyze(args[0]);
    break;
  case 'manage':
    if (!args[0]) { console.error('Usage: llm-ctx manage <file>'); process.exit(1); }
    manage(args[0]);
    break;
  case 'demo':
    demo();
    break;
  case 'help':
  case '--help':
  case '-h':
  case undefined:
    usage();
    break;
  default:
    console.error(`Unknown command: ${cmd}`);
    usage();
    process.exit(1);
}
