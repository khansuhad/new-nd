import './env';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { runMigrations } from './db/migrate';
import { getPort } from './env';

async function bootstrap() {
  await runMigrations();

  const app = await NestFactory.create(AppModule);
  
  app.enableCors({
    origin: true, // Allow all origins (for development only)
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    credentials: true, // Allow cookies/auth headers
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });
  const port = getPort();
  await app.listen(port);
  console.log(`Server listening on http://localhost:${port}`);
}

bootstrap();