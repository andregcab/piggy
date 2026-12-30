import request from 'supertest';
import { createTestApp, PASSWORD, resetDatabase, TestApp } from './e2e-utils';

// Rate limiting is switched off for the rest of the e2e suite (see e2e-env.ts) because those
// tests register many users from one address. This file turns it back on.
describe('auth rate limiting (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    process.env.AUTH_RATE_LIMIT = 'on';
    app = await createTestApp();
    await resetDatabase(app);
  });
  afterAll(async () => {
    process.env.AUTH_RATE_LIMIT = 'off';
    await app.close();
  });

  const login = (ip: string) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Piggy-Request', '1')
      .set('CF-Connecting-IP', ip)
      .send({ username: 'nobody', password: 'Wrong12345' });

  const register = (ip: string, username: string) =>
    request(app.getHttpServer())
      .post('/auth/register')
      .set('X-Piggy-Request', '1')
      .set('CF-Connecting-IP', ip)
      .send({ username, password: PASSWORD, passwordConfirm: PASSWORD });

  it('blocks an address after 10 login attempts in a minute, per visitor IP', async () => {
    for (let i = 0; i < 10; i++) await login('203.0.113.1').expect(401);
    const blocked = await login('203.0.113.1').expect(429);
    expect((blocked.body as { message: string }).message).toMatch(
      /too many attempts/i,
    );
    await login('203.0.113.2').expect(401);
  });

  it('allows 5 sign-ups per address per hour', async () => {
    for (let i = 0; i < 5; i++)
      await register('203.0.113.3', `u${i}`).expect(201);
    await register('203.0.113.3', 'u5').expect(429);
  });

  it('falls back to X-Real-IP when the request did not come through Cloudflare', async () => {
    const viaLan = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .set('X-Piggy-Request', '1')
        .set('X-Real-IP', '192.168.1.50')
        .send({ username: 'nobody', password: 'Wrong12345' });
    for (let i = 0; i < 10; i++) await viaLan().expect(401);
    await viaLan().expect(429);
  });
});
