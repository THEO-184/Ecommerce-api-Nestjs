import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(900),
  PAYSTACK_SECRET_KEY: z.string().min(10),
  PAYSTACK_CURRENCY: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default('GHS'),
  PAYSTACK_CALLBACK_URL: z
    .url()
    .default('http://localhost:3000/api/payments/callback'),
});

export type Env = z.infer<typeof envSchema>;
export const ENV = Symbol('ENV');
