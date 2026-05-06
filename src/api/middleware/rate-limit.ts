import { Request, Response, NextFunction } from 'express';
import { logger } from '../../utils/logger';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

interface RateLimitStore {
  [ip: string]: RateLimitEntry;
}

// In-memory rate limit store
const rateLimitStore: RateLimitStore = {};

// Configuration
const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS = 100; // 100 requests per window

/**
 * Clean up expired entries periodically
 */
setInterval(() => {
  const now = Date.now();
  for (const ip in rateLimitStore) {
    if (rateLimitStore[ip].resetTime < now) {
      delete rateLimitStore[ip];
    }
  }
}, WINDOW_MS);

/**
 * Get client IP address from request
 */
function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Rate limit middleware
 * Limits requests per IP address to MAX_REQUESTS per WINDOW_MS
 */
export function rateLimitMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const ip = getClientIp(req);
  const now = Date.now();

  // Initialize or reset entry
  if (!rateLimitStore[ip] || rateLimitStore[ip].resetTime < now) {
    rateLimitStore[ip] = {
      count: 1,
      resetTime: now + WINDOW_MS
    };
    logger.debug(`Rate limit: Initialized counter for ${ip}`);
    next();
    return;
  }

  rateLimitStore[ip].count++;
  logger.debug(`Rate limit: ${ip} has made ${rateLimitStore[ip].count} requests`);

  if (rateLimitStore[ip].count > MAX_REQUESTS) {
    const retryAfter = Math.ceil((rateLimitStore[ip].resetTime - now) / 1000);
    logger.warn(`Rate limit exceeded for IP: ${ip}`);
    res.status(429).json({
      error: 'Too Many Requests',
      message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
      retryAfter: retryAfter
    });
    return;
  }

  next();
}

export { getClientIp };
