import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const isProd = process.env.NODE_ENV === 'production';
  if (
    isProd &&
    (!process.env.JWT_SECRET ||
      process.env.JWT_SECRET === 'dev-secret-change-in-production')
  ) {
    throw new Error(
      'JWT_SECRET must be set in production. Generate with: openssl rand -base64 32',
    );
  }

  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
