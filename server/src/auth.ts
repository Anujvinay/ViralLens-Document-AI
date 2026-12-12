import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken'; import { env } from './config.js'; import type { Request, Response, NextFunction } from 'express';
export async function hashPassword(password: string) { return bcrypt.hash(password, 12); } export async function verifyPassword(password: string, hash: string) { return bcrypt.compare(password, hash); }
export const cookieOptions={httpOnly:true,sameSite:'lax' as const,secure:env.COOKIE_SECURE?env.COOKIE_SECURE==='true':env.NODE_ENV==='production'};
export function setAuth(res: Response, id: string) { res.cookie('vl_session', jwt.sign({ sub: id }, env.JWT_SECRET, { expiresIn: '7d' }), { ...cookieOptions, maxAge: 7*24*60*60*1000 }); }
export function requireAuth(req: Request, res: Response, next: NextFunction) { try { const token = req.cookies?.vl_session; if (!token) return res.status(401).json({ error: 'Authentication required' }); const decoded = jwt.verify(token, env.JWT_SECRET) as { sub: string }; req.userId = decoded.sub; next(); } catch { return res.status(401).json({ error: 'Authentication required' }); } }
declare global { namespace Express { interface Request { userId?: string } } }
