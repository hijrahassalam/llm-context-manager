/**
 * llm-context-manager — Express/Connect middleware
 *
 * Automatically manages context for incoming chat requests.
 * Attaches managed context to req.messages and stats to req.contextStats.
 */

import { ContextManager } from './manager.js';

/**
 * Create Express/Connect-compatible middleware for automatic context management.
 *
 * @param {Object} config - Same config as ContextManager constructor
 * @returns {Function} Middleware function (req, res, next)
 */
export function createContextMiddleware(config = {}) {
  return function contextMiddleware(req, res, next) {
    const mgr = new ContextManager(config);

    if (req.messages && Array.isArray(req.messages)) {
      for (const msg of req.messages) {
        if (msg.role === 'system') {
          mgr.setSystem(msg.content);
        } else {
          mgr.add(msg);
        }
      }
      req.messages = mgr.getContext();
      req.contextStats = mgr.getStats();
    }

    next();
  };
}
