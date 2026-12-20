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
    /**
     * Which proxies in front of the API may report the client address (X-Forwarded-For), used for
     * client IPs and rate limits. Either a hop count (the Next.js server counts as one), or a comma-
     * separated list of trusted proxy addresses or subnets, e.g. "loopback,203.0.113.10" (the
     * names loopback, linklocal and uniquelocal are allowed), as Express's "trust proxy" setting takes.
     */
    TRUST_PROXY: z
      .string()
      .trim()
      .default('1')
      .refine(
        (value) =>
          /^\d+$/.test(value) ||
          value
            .split(',')
            .map((entry) => entry.trim())
            .every((entry) => /^(loopback|linklocal|uniquelocal|[0-9a-f:.]+(\/\d{1,3})?)$/i.test(entry)),
        'TRUST_PROXY must be a hop count, or a comma-separated list of IP addresses, subnets, loopback, linklocal or uniquelocal',
      )
      .transform((value): number | string[] =>
        /^\d+$/.test(value) ? Number(value) : value.split(',').map((entry) => entry.trim()),
      ),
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
