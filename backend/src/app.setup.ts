import { INestApplication, ValidationPipe } from '@nestjs/common';

function getCorsOrigin(): boolean | string | string[] {
  const cors = process.env.CORS_ORIGIN?.trim();
  if (!cors) return true; // allow all
  return cors
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/** Global app configuration shared by main.ts and the e2e tests, so tests run the real setup. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({ origin: getCorsOrigin(), credentials: true });
}
