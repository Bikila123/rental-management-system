import { sql } from 'drizzle-orm';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { db, dbDriver, runMigrations } from '../src/db/client.js';

export const app = createApp();
export const api = (path: string) => `/api/v1${path}`;

/**
 * A real PostgreSQL test database keeps data between runs, so each test file starts
 * from an empty schema. Refuses to wipe a database whose name does not mention "test".
 */
async function resetPostgresSchema() {
  const databaseName = new URL(env.DATABASE_URL).pathname.slice(1);
  if (!/test/i.test(databaseName)) {
    throw new Error(`Refusing to reset "${databaseName}": TEST_DATABASE_URL must point to a database named *test*`);
  }
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  await db.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
}

let migrated: Promise<void> | undefined;
export function setupDatabase() {
  migrated ??= (async () => {
    if (dbDriver === 'postgres') await resetPostgresSchema();
    await runMigrations();
  })();
  return migrated;
}

let counter = 0;

/** Registers a fresh organization and returns helpers bound to its owner token. */
export async function signUp(organizationName = 'Test Business Center') {
  counter += 1;
  const email = `owner${counter}-${Date.now()}@example.com`;
  const response = await request(app)
    .post(api('/auth/register'))
    .send({ organizationName, name: 'Owner User', email, password: 'password123' })
    .expect(201);
  const token: string = response.body.data.token;
  const auth = { Authorization: `Bearer ${token}` };
  return {
    token,
    email,
    organization: response.body.data.organization,
    get: (path: string) => request(app).get(api(path)).set(auth),
    post: (path: string, body?: object) => request(app).post(api(path)).set(auth).send(body ?? {}),
    patch: (path: string, body: object) => request(app).patch(api(path)).set(auth).send(body),
    put: (path: string, body: object) => request(app).put(api(path)).set(auth).send(body),
    delete: (path: string) => request(app).delete(api(path)).set(auth),
  };
}

export type Client = Awaited<ReturnType<typeof signUp>>;
