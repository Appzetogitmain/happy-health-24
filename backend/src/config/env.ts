import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .default('mongodb://127.0.0.1:27017/happyhealth24'),
  TEST_MONGODB_URI: z.string().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  WEB_LIVE_TRACKING_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform(value => value === 'true'),
  OTP_HASH_SECRET: z.string().optional(),
  ALLOW_TEST_AUTH_SINK: z
    .enum(['true', 'false'])
    .default('false')
    .transform(value => value === 'true'),
  JWT_SECRET: z.string().optional(),
  HEALTH_DATA_ENCRYPTION_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production' && (!process.env.MONGODB_URI || !process.env.CORS_ORIGIN?.trim())) {
  console.error('Production requires explicit MONGODB_URI and CORS_ORIGIN');
  process.exit(1);
}

if (data.NODE_ENV === 'production' && data.ALLOW_TEST_AUTH_SINK) {
  console.error('Production must not enable ALLOW_TEST_AUTH_SINK');
  process.exit(1);
}

if (data.NODE_ENV === 'production' && (!data.OTP_HASH_SECRET || data.OTP_HASH_SECRET.length < 32)) {
  console.error('Production requires OTP_HASH_SECRET (at least 32 characters)');
  process.exit(1);
}

if (data.NODE_ENV === 'production' && !data.HEALTH_DATA_ENCRYPTION_KEY) {
  console.error('Production requires HEALTH_DATA_ENCRYPTION_KEY (32 bytes hex or base64)');
  process.exit(1);
}

export const env = {
  ...data,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  corsOrigins: data.CORS_ORIGIN.split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
};
