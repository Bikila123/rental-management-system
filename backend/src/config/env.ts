import { z } from 'zod';

// Load variables from a local .env file when present (Node >= 20.12).
if (process.env.NODE_ENV !== 'test') {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file: rely on the process environment.
  }
}

const DEV_JWT_SECRET = 'dev-only-insecure-jwt-secret-change-me';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    /**
     * MySQL 8 connection URL: mysql://user:password@host:3306/database. Query parameters are
     * passed to the mysql2 driver, e.g. ?ssl={"rejectUnauthorized":true} for TLS, or
     * ?allowPublicKeyRetrieval=true for MySQL 8 password auth without TLS on a trusted network.
     */
    DATABASE_URL: z
      .string()
      .regex(/^mysql:\/\//, 'DATABASE_URL must be a mysql:// URL')
      .default('mysql://rental:rental@localhost:3306/rental_management?allowPublicKeyRetrieval=true'),
    JWT_SECRET: z.string().min(16).default(DEV_JWT_SECRET),
    JWT_TTL_HOURS: z.coerce.number().int().positive().default(168),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    AUTO_MIGRATE: z.stringbool().default(true),
    JOBS_ENABLED: z.stringbool().default(true),
    /** Mark the auth cookie Secure (HTTPS only). Defaults to true in production. */
    COOKIE_SECURE: z.stringbool().optional(),
    /** Reverse-proxy hops in front of the API (the Next.js server counts as one); used for client IPs. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && value.JWT_SECRET === DEV_JWT_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'JWT_SECRET must be set in production' });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
