import '../env';
import { db, pool } from './drizzle';
import { users } from './schema';

async function seed() {
  await db
    .insert(users)
    .values([
      { name: 'Alice', email: 'alice@example.com' },
      { name: 'Bob', email: 'bob@example.com' },
    ])
    .onConflictDoNothing({ target: users.email });

  console.log('Seed data inserted.');
}

seed()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => pool.end());
