import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

declare global {
  // Express Request userId injected by requireAuth after JWT cookie verification.
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : env.NODE_ENV === 'production'
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function setAuth(res: Response, id: string): void {
  res.cookie('vl_session', jwt.sign({ sub: id }, env.JWT_SECRET, { expiresIn: '7d' }), {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = req.cookies?.vl_session;
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const decoded = jwt.verify(token, env.JWT_SECRET) as { sub: string };
    req.userId = decoded.sub;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication required' });
  }
}
