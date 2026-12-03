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
