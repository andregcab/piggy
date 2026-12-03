import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import {
  authed,
  createTestApp,
  PASSWORD,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

describe('auth (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
  });
  afterAll(async () => {
    await app.close();
  });

  it('registers a user with default categories and a working token', async () => {
    const { token } = await registerUser(app, 'alice');
    const me = await authed(app, token).get('/auth/me').expect(200);
    expect((me.body as { username: string }).username).toBe('alice');
    const cats = await authed(app, token).get('/categories').expect(200);
    expect((cats.body as unknown[]).length).toBeGreaterThan(5);
  });

  it('accepts passwords with any symbols and spaces', async () => {
    const password = 'Correct-Horse #Battery9';
    await registerUser(app, 'alice', password);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'alice', password })
      .expect(201);
  });

  it('still enforces length and mixed case + digit', async () => {
    for (const password of ['Sh0rt!', 'alllowercase-1', 'NoDigits-Here']) {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ username: 'alice', password, passwordConfirm: password })
        .expect(400);
    }
  });

  it('reports sign-up as open by default', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/config')
      .expect(200);
    expect(res.body).toEqual({ registrationEnabled: true });
  });

  it('closes sign-up when REGISTRATION_ENABLED=false, without affecting logins', async () => {
    await registerUser(app, 'alice');
    process.env.REGISTRATION_ENABLED = 'false';
    try {
      const cfg = await request(app.getHttpServer())
        .get('/auth/config')
        .expect(200);
      expect(cfg.body).toEqual({ registrationEnabled: false });
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username: 'mallory',
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        })
        .expect(403);
      expect((res.body as { message: string }).message).toMatch(/closed/i);
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'alice', password: PASSWORD })
        .expect(201);
    } finally {
      delete process.env.REGISTRATION_ENABLED;
    }
  });

  it('rejects a duplicate username', async () => {
    await registerUser(app, 'alice');
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        username: 'alice',
        password: PASSWORD,
        passwordConfirm: PASSWORD,
      })
      .expect(409);
  });

  it('logs in with the right password and rejects the wrong one', async () => {
    await registerUser(app, 'alice');
    const ok = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'alice', password: PASSWORD })
      .expect(201);
    const token = (ok.body as { token: string }).token;
    await authed(app, token).get('/auth/me').expect(200);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'alice', password: 'Wrong12345' })
      .expect(401);
  });

  it('requires a token on protected routes', async () => {
    await request(app.getHttpServer()).get('/transactions').expect(401);
    await request(app.getHttpServer())
      .get('/transactions')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
  });

  it('changing the password logs out other sessions but keeps this one', async () => {
    const { token: oldSession } = await registerUser(app, 'alice');
    const res = await authed(app, oldSession)
      .patch('/auth/me/password')
      .send({
        currentPassword: PASSWORD,
        newPassword: 'NewPassword456',
        newPasswordConfirm: 'NewPassword456',
      })
      .expect(200);
    const fresh = (res.body as { token: string }).token;
    expect(typeof fresh).toBe('string');
    await authed(app, oldSession).get('/auth/me').expect(401);
    await authed(app, fresh).get('/auth/me').expect(200);
  });

  it('accepts tokens issued before session versioning until the password changes', async () => {
    const { userId } = await registerUser(app, 'alice');
    const legacy = app.get(JwtService).sign({ sub: userId });
    await authed(app, legacy).get('/auth/me').expect(200);
    await authed(app, legacy)
      .patch('/auth/me/password')
      .send({
        currentPassword: PASSWORD,
        newPassword: 'NewPassword456',
        newPasswordConfirm: 'NewPassword456',
      })
      .expect(200);
    await authed(app, legacy).get('/auth/me').expect(401);
  });

  it('changes the password: the old one stops working, the new one works', async () => {
    const { token } = await registerUser(app, 'alice');
    await authed(app, token)
      .patch('/auth/me/password')
      .send({
        currentPassword: PASSWORD,
        newPassword: 'NewPassword456',
        newPasswordConfirm: 'NewPassword456',
      })
      .expect(200);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'alice', password: PASSWORD })
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'alice', password: 'NewPassword456' })
      .expect(201);
  });
});
