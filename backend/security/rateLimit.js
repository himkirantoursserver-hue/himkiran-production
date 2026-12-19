// backend/security/rateLimit.js
// Tiny in-memory limiter: at most `limit` hits per `windowMs` for each key.
export function createLimiter({ limit, windowMs }) {
  const hits = new Map();
  return {
    isBlocked(key) {
      const now = Date.now();
      const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
      hits.set(key, recent);
      return recent.length >= limit;
    },
    hit(key) {
      if (hits.size > 5000) hits.clear();
      hits.set(key, [...(hits.get(key) || []), Date.now()]);
    },
    reset(key) {
      hits.delete(key);
    },
  };
}
