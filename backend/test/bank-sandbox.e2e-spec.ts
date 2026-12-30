import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { BankService } from '../src/bank-sandbox/bank.service';
import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  type TestApp,
} from './e2e-utils';

describe('isolated bank sandbox', () => {
  let app: TestApp;
  let db: PrismaService;
  let alice: ReturnType<typeof authed>;
  let id: string;
  const base = '/bank-sandbox';
  const post = (action: string) => alice.post(base + '/' + action);
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const user = await registerUser(app, 'alice');
    id = user.userId;
    alice = authed(app, user.token);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    for (const key of [
      'PLAID_SANDBOX_CLIENT_ID',
      'PLAID_SANDBOX_SECRET',
      'PIGGY_SANDBOX_TOKEN_KEY',
      'INVITE_OWNER_ID',
      'REGISTRATION_MODE',
    ])
      delete process.env[key];
  });
  afterAll(async () => {
    await app.close();
  });

  it('keeps test data out of budgets, CSV imports and other users’ sessions', async () => {
    await request(app.getHttpServer()).get(base).expect(401);
    const bob = authed(app, (await registerUser(app, 'bob')).token);
    const offline = jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new Error('unexpected provider call'));
    await post('link').expect(403);
    await post('sample').expect(201);
    await post('sample').expect(400);
    const before = await alice.get(base).expect(200);
    expect(before.body).toHaveProperty('connection.entries.length', 7);
    await bob
      .get(base)
      .expect(200, { canLink: false, connection: null, pending: false });
    await bob.post(base + '/disconnect').expect(409);
    await post('purchase').expect(201);
    await post('sync').expect(201);
    await post('sync').expect(201);
    const after = await alice.get(base);
    expect(after.body).toHaveProperty('connection.entries.length', 8);
    expect(after.body).not.toHaveProperty('connection.access');
    expect(after.body).not.toHaveProperty('connection.cursor');
    expect(await db.account.count()).toBe(0);
    expect(await db.transaction.count()).toBe(0);
    expect(await db.importJob.count()).toBe(0);
    await post('expire').expect(201);
    await post('sync').expect(409);
    const restored = await post('reconnect').expect(201);
    expect(restored.body).toHaveProperty('connection.reconnect', false);
    expect(restored.body).toHaveProperty('connection.entries.length', 8);
    await post('disconnect').expect(201);
    expect(await db.bankSandbox.count()).toBe(0);
    expect(offline).not.toHaveBeenCalled();
  });
  it('runs due jobs while nobody is signed in', async () => {
    await post('sample').expect(201);
    await post('purchase').expect(201);
    await alice.post('/auth/logout').expect(201);
    await db.bankSandbox.update({
      where: { userId: id },
      data: { nextSync: new Date(0) },
    });
    await app.get(BankService).runDue();
    const saved = await db.bankSandbox.findUniqueOrThrow({
      where: { userId: id },
    });
    expect(saved.nextSync!.getTime()).toBeGreaterThan(Date.now());
    expect(saved.snapshot).not.toContainEqual(
      expect.objectContaining({ pending: true }),
    );
  });
  it('exercises Hosted Link, updates and removal with mocked Plaid Sandbox responses', async () => {
    const other = authed(app, (await registerUser(app, 'other')).token);
    process.env.INVITE_OWNER_ID = id;
    process.env.REGISTRATION_MODE = 'invite';
    process.env.PLAID_SANDBOX_CLIENT_ID = 'sample-client';
    process.env.PLAID_SANDBOX_SECRET = 'test-secret';
    process.env.PIGGY_SANDBOX_TOKEN_KEY = 'ef'.repeat(32);
    const stub = jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new Error('unexpected request'));
    const respond = (body: object, status = 200) =>
      stub.mockResolvedValueOnce(
        new Response(JSON.stringify(body), { status }),
      );
    const link = {
      link_token: 'link-sandbox-mock',
      hosted_link_url: 'https://secure.plaid.com/hl/example',
    };
    const result = {
      link_sessions: [
        {
          finished_at: 'now',
          results: {
            item_add_results: [
              {
                public_token: 'public-sandbox-fake',
                institution: { name: 'Test Bank' },
              },
            ],
          },
        },
      ],
    };
    const row = {
      transaction_id: 'tx1',
      name: 'Market',
      account_id: 'a',
      date: '2026-01-01',
      amount: 1.25,
      pending: true,
    };
    const page = {
      accounts: [{ account_id: 'a', name: 'Checking' }],
      added: [row],
      modified: [],
      removed: [],
      has_more: false,
      next_cursor: 'a',
    };
    await other.post(base + '/link').expect(403);
    respond(link);
    await post('link').expect(201, { url: link.hosted_link_url });
    const saved = () =>
      db.bankSandbox.findUniqueOrThrow({ where: { userId: id } });
    expect((await saved()).link).not.toContain('link-sandbox');
    respond(result);
    respond({ access_token: 'access-sandbox-private' });
    respond(page);
    const connected = await post('finish').expect(201);
    expect(connected.body).toHaveProperty('connection.entries.0.cents', -125);
    expect(connected.text).not.toContain('access-sandbox');
    expect((await saved()).access).not.toContain('access-sandbox');
    await post('finish').expect(400);
    respond({
      ...page,
      next_cursor: 'b',
      added: [
        {
          ...row,
          pending: false,
          pending_transaction_id: 'tx1',
          transaction_id: 'tx2',
        },
      ],
    });
    const posted = await post('sync').expect(201);
    expect(posted.body).toHaveProperty('connection.entries.length', 1);
    expect(posted.body).toHaveProperty('connection.entries.0.id', 'tx2');
    respond({ error_code: 'TEMPORARY_FAILURE', message: 'test-secret' }, 503);
    const failed = await post('sync').expect(201);
    expect(failed.body).toHaveProperty('connection.failed', true);
    expect(failed.text).not.toContain('test-secret');
    expect((await saved()).cursor).toBe('b');
    respond({ error_code: 'ITEM_LOGIN_REQUIRED' }, 400);
    expect((await post('sync')).body).toHaveProperty(
      'connection.reconnect',
      true,
    );
    respond(link);
    await post('link').expect(201);
    respond({ link_sessions: [{ finished_at: 'now', on_success: {} }] });
    respond({ ...page, added: [], next_cursor: 'c' });
    await post('finish').expect(201);
    expect((await saved()).cursor).toBe('c');
    respond({ error_code: 'ERROR' }, 503);
    await post('disconnect').expect(503);
    expect(await db.bankSandbox.count()).toBe(1);
    respond({ removed: true });
    await post('disconnect').expect(201);
    expect(await db.bankSandbox.count()).toBe(0);
    for (const [url] of stub.mock.calls)
      expect(url).toMatch(/^https:\/\/sandbox\.plaid\.com\//);
    expect(stub.mock.calls[0][1]?.body).toContain(
      '"products":["transactions"]',
    );
    expect(stub.mock.calls.at(-1)?.[0]).toBe(
      'https://sandbox.plaid.com/item/remove',
    );
  });
});
