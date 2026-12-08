import type { NextFunction, Request, Response } from "express";

export type RateLimitOptions = {
  windowMs: number;
  max: number;
};

export function createRateLimiter({ windowMs, max }: RateLimitOptions) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    if (max <= 0 || windowMs <= 0) {
      next();
      return;
    }
    const now = Date.now();
    // Periodically prune expired buckets to bound memory
    if (buckets.size > 1000) {
      for (const [key, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(key);
      }
    }
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfter)).status(429).json({
        error: "Rate limit exceeded. Retry later.",
      });
      return;
    }
    existing.count += 1;
    next();
  };
}

export function securityHeaders(allowFramePreview: boolean) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "no-referrer");
    res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (!allowFramePreview || req.path !== "/") {
      res.set("X-Frame-Options", "DENY");
    }
    next();
  };
}

export function redactSecrets(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/giu, "Bearer [REDACTED]")
    .replace(/eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{3,}\.[A-Za-z0-9_-]{3,}/gu, "[REDACTED_JWT]")
    .replace(/\b[0-9a-f]{32,}\b/giu, "[REDACTED_HEX]");
}
