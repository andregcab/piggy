import { PrivateErrorsFilter } from './private-errors.filter';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';

export function appOrigins() {
  const production = process.env.NODE_ENV === 'production';
  const origins = (
    process.env.CORS_ORIGIN ||
    (production ? '' : 'http://localhost:5173,http://127.0.0.1:5173')
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    !origins.length ||
    origins.some((o) => {
      const url = new URL(o);
      return (
        url.origin !== o ||
        (url.protocol !== 'https:' &&
          (production ||
            !['localhost', '127.0.0.1'].includes(url.hostname) ||
            url.protocol !== 'http:'))
      );
    })
  )
    throw new Error('Configure CORS_ORIGIN with the exact HTTPS app origin');
  return origins;
}

export function configureApp(app: INestApplication): void {
  const origins = appOrigins();
  if (process.env.NODE_ENV === 'production') {
    app.useGlobalFilters(new PrivateErrorsFilter(app.getHttpAdapter()));
  }
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({
    origin: origins,
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Piggy-Request'],
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    // Require a non-simple request even for anonymous login and multipart uploads.
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      (req.get('X-Piggy-Request') !== '1' ||
        (req.headers.origin !== undefined &&
          !origins.includes(req.headers.origin)))
    ) {
      return res.status(403).json({ message: 'Refresh Piggy and try again.' });
    }
    next();
  });
}
