import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'), COOKIE_SECURE:z.enum(['true','false']).optional(), PORT: z.coerce.number().default(5000), FRONTEND_URL: z.string().url().default('http://localhost:3000'), MONGODB_URI: z.string().min(1), JWT_SECRET: z.string().min(32), AI_PROVIDER: z.enum(['gemini']).default('gemini'), GEMINI_API_KEY: z.string().min(1), GEMINI_GENERATION_MODEL: z.string().default('gemini-flash-latest'), GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'), GEMINI_EMBEDDING_DIMENSIONS: z.coerce.number().default(3072), MAX_UPLOAD_MB: z.coerce.number().int().positive().default(20)
});
export const env = schema.parse(process.env);
