import { closeDatabase, runMigrations } from './client.js';

await runMigrations();
console.log('Database migrations applied.');
await closeDatabase();
