import type { RequestHandler } from "express";

type RateLimitOptions = {
  keyPrefix: string;
  maxRequests: number;
  windowMs: number;
};

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const entries = new Map<string, RateLimitEntry>();

function getClientKey(requestIp: string, keyPrefix: string): string {
  return `${keyPrefix}:${requestIp}`;
}

export function createRateLimiter(
  options: RateLimitOptions,
): RequestHandler {
  return (req, res, next) => {
    const now = Date.now();

    for (const [key, entry] of entries) {
      if (entry.resetAt <= now) {
        entries.delete(key);
      }
    }

    const key = getClientKey(req.ip ?? "unknown", options.keyPrefix);
    const existing = entries.get(key);

    if (!existing) {
      entries.set(key, {
        count: 1,
        resetAt: now + options.windowMs,
      });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );

      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: "Rate limit exceeded. Please try again later.",
        retryAfterSeconds,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

export const workspaceCreationLimiter = createRateLimiter({
  keyPrefix: "workspace-create",
  maxRequests: 5,
  windowMs: 60_000,
});

export const workspaceAnalysisLimiter = createRateLimiter({
  keyPrefix: "workspace-analyze",
  maxRequests: 10,
  windowMs: 60_000,
});

export function resetRateLimits(): void {
  entries.clear();
}