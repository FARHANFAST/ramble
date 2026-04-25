/**
 * Simple in-memory TTL cache for idempotent external API responses.
 * Not suitable for multi-process deployments; good enough for MVP single-node.
 */

const store = new Map();
const MAX_ENTRIES = 500;

function pruneIfNeeded() {
  if (store.size <= MAX_ENTRIES) {
    return;
  }
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) {
      store.delete(key);
    }
  }
  if (store.size > MAX_ENTRIES) {
    const firstKey = store.keys().next().value;
    if (firstKey) store.delete(firstKey);
  }
}

/**
 * @template T
 * @param {string} key
 * @param {number} ttlMs
 * @param {() => Promise<T>} factory
 * @returns {Promise<T>}
 */
async function withTtlCache(key, ttlMs, factory) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }
  pruneIfNeeded();
  const value = await factory();
  store.set(key, { value, expiresAt: now + ttlMs });
  return value;
}

module.exports = {
  withTtlCache,
};
