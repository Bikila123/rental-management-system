import { fileURLToPath } from 'node:url';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import * as schema from './schema.js';

export type Schema = typeof schema;
export type Database = MySql2Database<Schema>;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
/** Anything that can run a query: the database itself or an open transaction. */
export type Executor = Database | Transaction;

const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** The database name in a mysql:// URL, e.g. "rental_management". */
export function databaseName(url: string): string {
  const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  if (!name) throw new Error('DATABASE_URL must include a database name, e.g. mysql://user:pass@host:3306/rental_management');
  return name;
}

const pool = mysql.createPool({
  uri: env.DATABASE_URL,
  connectionLimit: 10,
  // Timestamps are written and read as UTC; keep the session clock in UTC too
  // so CURRENT_TIMESTAMP defaults and NOW() agree with the application.
  timezone: 'Z',
  charset: 'utf8mb4',
});
pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

export const db: Database = drizzle({ client: pool, schema, mode: 'default', casing: 'snake_case' });

/** MySQL 8's default utf8mb4 collation; MariaDB lacks it and gets its own utf8mb4 default instead. */
const PREFERRED_COLLATION = 'utf8mb4_0900_ai_ci';

/** Runs a CREATE/ALTER DATABASE clause with utf8mb4, falling back to the server's utf8mb4 default collation. */
async function withUtf8mb4(connection: mysql.Connection, statement: string) {
  try {
    await connection.query(`${statement} CHARACTER SET utf8mb4 COLLATE ${PREFERRED_COLLATION}`);
  } catch (error) {
    if ((error as { code?: string }).code !== 'ER_UNKNOWN_COLLATION') throw error;
    await connection.query(`${statement} CHARACTER SET utf8mb4`);
  }
}

/**
 * Creates the database named in DATABASE_URL when it does not exist yet (needs the CREATE privilege).
 * A database created elsewhere (in cPanel, say) with another default character set is switched to
 * utf8mb4 while it is still empty, so the tables the migrations create store any language.
 */
async function ensureDatabase() {
  const url = new URL(env.DATABASE_URL);
  const name = databaseName(env.DATABASE_URL);
  url.pathname = '/';
  const connection = await mysql.createConnection({ uri: url.toString() });
  try {
    const id = connection.escapeId(name);
    try {
      await withUtf8mb4(connection, `CREATE DATABASE IF NOT EXISTS ${id}`);
    } catch (error) {
      // Without the CREATE privilege the database must already exist; migrating reports it if not.
      console.warn(`Could not create database "${name}": ${(error as Error).message}`);
    }
    const [rows] = await connection.query<mysql.RowDataPacket[]>(
      `SELECT s.DEFAULT_CHARACTER_SET_NAME AS charset,
              (SELECT COUNT(*) FROM information_schema.TABLES t WHERE t.TABLE_SCHEMA = s.SCHEMA_NAME) AS tables
         FROM information_schema.SCHEMATA s WHERE s.SCHEMA_NAME = ?`,
      [name],
    );
    const schema = rows[0];
    if (schema && schema.charset !== 'utf8mb4' && Number(schema.tables) === 0) {
      try {
        await withUtf8mb4(connection, `ALTER DATABASE ${id}`);
        console.log(`Database "${name}" switched from ${schema.charset} to utf8mb4.`);
      } catch (error) {
        console.warn(
          `Database "${name}" uses ${schema.charset}, so text outside that character set cannot be stored, ` +
            `and it could not be switched to utf8mb4: ${(error as Error).message}`,
        );
      }
    }
  } finally {
    await connection.end();
  }
}

export async function runMigrations() {
  await ensureDatabase();
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}

export async function closeDatabase() {
  await pool.end();
}
