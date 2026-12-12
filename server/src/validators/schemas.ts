import { z } from 'zod';

export const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(128)
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1).max(80)
});

export const chatRequestSchema = z.object({
  question: z.string().min(2).max(2000),
  conversationId: z.string().regex(OBJECT_ID_RE).optional(),
  documentIds: z.array(z.string().regex(OBJECT_ID_RE)).min(1).max(30).optional(),
  provider: z.enum(['gemini', 'groq']).optional(),
  allowFallback: z.boolean().optional(),
  truncateFrom: z.number().int().min(0).max(500).optional()
});
