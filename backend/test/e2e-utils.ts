import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

export type TestApp = INestApplication<App>;

/** Refuse to touch any database that isn't clearly a throwaway test database. */
export function assertTestDatabase(): void {
  const url = process.env.DATABASE_URL ?? '';
  const db = url.split('/').pop()?.split('?')[0] ?? '';
  if (!/_(e2e|test)$/.test(db)) {
    throw new Error(
      `Refusing to run e2e tests against database "${db}": its name must end in _e2e or _test.`,
    );
  }
}

export async function createTestApp(): Promise<TestApp> {
  assertTestDatabase();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<TestApp>();
  configureApp(app);
  // Listen on IPv4 loopback ourselves. Otherwise supertest listens on all interfaces at a random
  // port and then requests 127.0.0.1:<port>, which reaches whatever other local process holds that
  // port on 127.0.0.1 (seen as rare, random 404s on a busy machine).
  await app.listen(0, '127.0.0.1');
  return app;
}

export async function resetDatabase(app: TestApp): Promise<void> {
  assertTestDatabase();
  const prisma = app.get(PrismaService);
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} CASCADE`);
}

export const PASSWORD = 'Password123';

export function cookieOf(res: request.Response) {
  const cookies = res.get('Set-Cookie');
  const cookie = cookies?.find((c) => c.startsWith('piggy-session='));
  if (!cookie) throw new Error('Missing session cookie');
  expect(cookie).toMatch(/HttpOnly/);
  expect(cookie).toMatch(/SameSite=Lax/);
  expect(res.body ?? {}).not.toHaveProperty('token');
  return cookie.split(';')[0];
}

export async function registerUser(
  app: TestApp,
  username: string,
  password = PASSWORD,
): Promise<{ token: string; userId: string }> {
  const res = await request(app.getHttpServer())
    .post('/auth/register')
    .set('X-Piggy-Request', '1')
    .send({ username, password, passwordConfirm: password })
    .expect(201);
  const body = res.body as { user: { id: string } };
  return { token: cookieOf(res), userId: body.user.id };
}

export function authed(app: TestApp, token: string) {
  const server = app.getHttpServer();
  const auth = { Cookie: token, 'X-Piggy-Request': '1' };
  return {
    get: (url: string) => request(server).get(url).set(auth),
    post: (url: string) => request(server).post(url).set(auth),
    patch: (url: string) => request(server).patch(url).set(auth),
    put: (url: string) => request(server).put(url).set(auth),
    delete: (url: string) => request(server).delete(url).set(auth),
  };
}
