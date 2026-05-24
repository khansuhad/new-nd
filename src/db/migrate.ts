import '../env';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as path from 'path';
import { getDatabaseUrl } from '../env';

const connectionString = getDatabaseUrl();
const migrationsFolder = path.join(process.cwd(), 'drizzle');

function getPgErrorCode(error: unknown): string | undefined {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.cause?.code ?? err?.code;
}

function isConnectionError(error: unknown): boolean {
  const code = getPgErrorCode(error);
  return code === 'ECONNREFUSED' || code === 'ENOTFOUND';
}

function isAuthError(error: unknown): boolean {
  return getPgErrorCode(error) === '28P01';
}

function printConnectionHelp() {
  const masked = connectionString.replace(
    /:([^:@/]+)@/,
    (_, password) => `:${'*'.repeat(Math.min(password.length, 8))}@`,
  );
  console.error('\n--- Database connection failed ---');
  console.error(`DATABASE_URL: ${masked}`);
  console.error('\nPostgreSQL must be running before you start the app.\n');
  console.error('  npm run db:up');
  console.error('  npm run dev\n');
}

function printAuthHelp() {
  const masked = connectionString.replace(
    /:([^:@/]+)@/,
    (_, password) => `:${'*'.repeat(Math.min(password.length, 8))}@`,
  );
  console.error('\n--- PostgreSQL password rejected (28P01) ---');
  console.error(`DATABASE_URL: ${masked}\n`);
  console.error(
    'Wrong host/port/password. Ports 5432 and 5433 may be other HISAB247 Docker DBs',
  );
  console.error(
    '(hisab247:hisab247 on 5432, app:app on 5433). This starter uses port 5434.\n',
  );
  console.error('Fix:');
  console.error('  1. npm run db:up');
  console.error(
    '  2. In .env: DATABASE_URL=postgres://postgres:postgres@localhost:5434/app',
  );
  console.error('  3. npm run dev\n');
  console.error(
    'Or set DATABASE_URL to match your own PostgreSQL user/password/database.',
  );
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runMigrations(retries = 10, delayMs = 1500) {
  let showedHelp = false;

  for (let attempt = 1; attempt <= retries; attempt++) {
    const pool = new Pool({ connectionString });
    try {
      const db = drizzle(pool);
      await migrate(db, { migrationsFolder });
      console.log('Database migrations applied.');
      return;
    } catch (error) {
      if (isAuthError(error)) {
        printAuthHelp();
        throw error;
      }
      if (!showedHelp && isConnectionError(error)) {
        printConnectionHelp();
        showedHelp = true;
      }
      if (attempt === retries) {
        throw error;
      }
      console.log(`Waiting for database (${attempt}/${retries})...`);
      await sleep(delayMs);
    } finally {
      await pool.end();
    }
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
