import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    COOKIE_SECURE: z.enum(['true', 'false']).optional(),
    PORT: z.coerce.number().default(5000),
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
    MONGODB_URI: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    AI_PROVIDER: z.enum(['gemini', 'groq']).default('gemini'),
    AI_FALLBACK_PROVIDER: z.enum(['none', 'groq']).optional(),
    GEMINI_API_KEY: z.string().min(1),
    GEMINI_GENERATION_MODEL: z.string().default('gemini-flash-latest'),
    GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
    GEMINI_EMBEDDING_DIMENSIONS: z.coerce.number().default(3072),
    GROQ_API_KEY: z.string().min(1).optional(),
    GROQ_GENERATION_MODEL: z.string().default('qwen/qwen3.8-27b'),
    MAX_UPLOAD_MB: z.coerce.number().int().positive().default(20)
  })
  .superRefine((value, ctx) => {
    if ((value.AI_PROVIDER === 'groq' || value.AI_FALLBACK_PROVIDER === 'groq') && !value.GROQ_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['GROQ_API_KEY'],
        message: 'GROQ_API_KEY is required when Groq is enabled'
      });
    }
  });

export const env = envSchema.parse(process.env);
