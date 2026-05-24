import { Controller, Get } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { db } from './db/drizzle';
import { users } from './db/schema';

@Controller()
export class AppController {
  @Get()
  root() {
    return { message: 'NestJS + Drizzle starter is running' };
  }

  @Get('health')
  async health() {
    await db.execute(sql`select 1`);
    return { status: 'ok', database: 'connected' };
  }

  @Get('users')
  async listUsers() {
    const rows = await db.select().from(users);
    return rows;
  }
}
