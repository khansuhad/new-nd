import './env';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { runMigrations } from './db/migrate';
import { getPort } from './env';

async function bootstrap() {
  await runMigrations();

  const app = await NestFactory.create(AppModule);
  
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') || true,
    credentials: process.env.CORS_CREDENTIALS === 'true',
  });
  
  const port = getPort();
  await app.listen(port);
  console.log(`Server listening on http://localhost:${port}`);
}

bootstrap();