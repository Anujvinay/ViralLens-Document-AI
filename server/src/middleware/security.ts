import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { OBJECT_ID_RE } from '../validators/schemas.js';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export class ProviderError extends Error {
  constructor(
    public status: number,
    message: string,
    public fallbackAvailable = false
  ) {
    super(message);
  }
}

export const apiRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: true
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: true
});

export function validateObjectIdParam(_req: Request, res: Response, next: NextFunction, id: string): void {
  if (OBJECT_ID_RE.test(id)) {
    next();
    return;
  }
  res.status(400).json({ error: 'Invalid id' });
}

/** Blocks cross-origin state-mutating requests outside auth bootstrap routes. */
export function originGuard(req: Request, res: Response, next: NextFunction): void {
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const isAuthEntry = req.path === '/api/auth/login' || req.path === '/api/auth/register';
  const origin = req.get('origin');
  const blockedOrigin = (origin && origin !== env.FRONTEND_URL) || (!origin && req.get('sec-fetch-site'));
  if (mutating && !isAuthEntry && blockedOrigin) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  next();
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof ProviderError) {
    res.status(err.status).json({
      error: err.message,
      ...(err.fallbackAvailable ? { fallbackAvailable: true } : {})
    });
    return;
  }
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: 'Invalid request', issues: err.issues });
    return;
  }
  const detail = err as { name?: string; code?: number | string; status?: number };
  console.error('request failed', detail?.name || 'unknown', detail?.status || detail?.code || '');
  if (detail?.status === 429) {
    res.status(429).json({ error: 'AI provider quota reached. Please try again later.' });
    return;
  }
  res.status(500).json({ error: 'Internal server error' });
}
