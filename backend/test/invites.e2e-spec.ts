import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  authed,
  createTestApp,
  PASSWORD,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

describe('single-use invitations', () => {
  let app: TestApp;
  let owner: ReturnType<typeof authed>;
  let other: ReturnType<typeof authed>;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await registerUser(app, 'owner');
    owner = authed(app, admin.token);
    other = authed(app, (await registerUser(app, 'other')).token);
    process.env.INVITE_OWNER_ID = admin.userId;
    process.env.REGISTRATION_ENABLED = 'false';
    process.env.REGISTRATION_MODE = 'invite';
  });
  afterEach(() => {
    delete process.env.INVITE_OWNER_ID;
    delete process.env.REGISTRATION_ENABLED;
    delete process.env.REGISTRATION_MODE;
  });
  afterAll(async () => {
    await app.close();
  });

  const signup = (username: string, inviteCode?: string) =>
    request(app.getHttpServer())
      .post('/auth/register')
      .set('X-Piggy-Request', '1')
      .send({
        username,
        password: PASSWORD,
        passwordConfirm: PASSWORD,
        inviteCode,
      });

  async function issue() {
    const response = await owner.post('/invites').expect(201);
    return response.body as { id: string; code: string; expiresAt: string };
  }

  it('only allows the owner to manage invites, and returns the secret once', async () => {
    await request(app.getHttpServer()).get('/invites').expect(401);
    await other.get('/invites').expect(403);
    await other.post('/invites').expect(403);
    const { id, expiresAt } = await issue();
    await other.delete('/invites/' + id).expect(403);
    await owner.get('/invites').expect(200, [{ id, expiresAt }]);
    expect(new Date(expiresAt).getTime() - Date.now()).toBeCloseTo(
      86400000,
      -4,
    );
    expect((await owner.get('/auth/me')).body).toHaveProperty(
      'canManageInvites',
      true,
    );
    expect((await other.get('/auth/me')).body).not.toHaveProperty(
      'canManageInvites',
    );
  });

  it('fails closed without an owner and refuses invalid, revoked and expired codes', async () => {
    await request(app.getHttpServer())
      .get('/auth/config')
      .expect(200, { registrationEnabled: true, inviteRequired: true });
    await signup('guest').expect(403);
    await signup('guest', 'wrong').expect(403);
    const revoked = await issue();
    await owner.delete('/invites/' + revoked.id).expect(200);
    await signup('guest', revoked.code).expect(403);
    const expired = await issue();
    await app.get(PrismaService).invite.update({
      where: { id: expired.id },
      data: { expiresAt: new Date(0) },
    });
    await signup('guest', expired.code).expect(403);
    const active = await issue();
    delete process.env.INVITE_OWNER_ID;
    await signup('guest', active.code).expect(403);
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Piggy-Request', '1')
      .send({ username: 'other', password: PASSWORD })
      .expect(201);
  });

  it('preserves the invite after a username conflict and admits exactly one concurrent signup', async () => {
    const { code } = await issue();
    await signup('owner', code).expect(409);
    const attempts = await Promise.all([
      signup('one', code),
      signup('two', ' ' + code + ' '),
    ]);
    expect(attempts.map((r) => r.status).sort()).toEqual([201, 403]);
    await signup('three', code).expect(403);
    await owner.get('/invites').expect(200, []);
  });
});
