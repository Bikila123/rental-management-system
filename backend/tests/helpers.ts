import mysql from 'mysql2/promise';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { databaseName, runMigrations } from '../src/db/client.js';

export const app = createApp();
export const api = (path: string) => `/api/v1${path}`;

/**
 * Each test file starts from an empty database, so runs never see each other's data.
 * Refuses to drop a database whose name does not mention "test".
 */
async function recreateTestDatabase() {
  const name = databaseName(env.DATABASE_URL);
  if (!/test/i.test(name)) {
    throw new Error(`Refusing to reset "${name}": TEST_DATABASE_URL must point to a database named *test*`);
  }
  const url = new URL(env.DATABASE_URL);
  url.pathname = '/';
  const connection = await mysql.createConnection({ uri: url.toString() });
  try {
    await connection.query(`DROP DATABASE IF EXISTS ${connection.escapeId(name)}`);
  } finally {
    await connection.end();
  }
}

let migrated: Promise<void> | undefined;
export function setupDatabase() {
  migrated ??= recreateTestDatabase().then(runMigrations);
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
