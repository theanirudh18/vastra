const MAX_TRACKED_KEYS = 10_000;

export function getClientIp(req) {
  return String(req.ip || req.socket?.remoteAddress || "unknown").slice(0, 64);
}

/**
 * Bounded in-memory sliding-window rate limiter keyed by client IP.
 * Evicts expired entries and caps tracked keys to prevent unbounded memory growth.
 */
export function createIpRateLimiter({
  windowMs,
  maxRequests,
  message = "Too many requests. Please try again later.",
  maxKeys = MAX_TRACKED_KEYS,
}) {
  const hits = new Map();
  let lastPrune = Date.now();

  function prune(now) {
    const cutoff = now - windowMs;
    for (const [key, timestamps] of hits) {
      const kept = timestamps.filter((ts) => ts > cutoff);
      if (kept.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, kept);
      }
    }
    lastPrune = now;
  }

  function checkAndRecord(key) {
    const now = Date.now();
    if (now - lastPrune >= Math.min(windowMs, 60_000) || hits.size >= maxKeys) {
      prune(now);
    }

    const cutoff = now - windowMs;
    const existing = (hits.get(key) || []).filter((ts) => ts > cutoff);

    if (existing.length >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing[0] + windowMs - now) / 1000));
      hits.set(key, existing);
      return { allowed: false, retryAfterSeconds };
    }

    if (!hits.has(key) && hits.size >= maxKeys) {
      // Drop the oldest tracked key when at capacity so memory stays strictly bounded.
      const oldestKey = hits.keys().next().value;
      if (oldestKey !== undefined) {
        hits.delete(oldestKey);
      }
    }

    existing.push(now);
    hits.set(key, existing);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  function middleware(req, res, next) {
    const ip = getClientIp(req);
    const result = checkAndRecord(ip);
    if (!result.allowed) {
      res.set("Retry-After", String(result.retryAfterSeconds));
      return res.status(429).json({
        error: message,
        retryAfterSeconds: result.retryAfterSeconds,
      });
    }
    return next();
  }

  middleware.clear = () => {
    hits.clear();
    lastPrune = Date.now();
  };

  middleware.checkAndRecord = checkAndRecord;
  return middleware;
}
