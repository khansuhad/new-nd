import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '.env') });

export function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ??
    'postgres://postgres:postgres@localhost:5434/app'
  );
}

export function getPort(): number {
  const port = Number(process.env.PORT ?? 3001);
  return Number.isFinite(port) ? port : 3000;
}
