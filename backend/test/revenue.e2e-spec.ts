import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

describe('revenue (e2e)', () => {
  let app: TestApp;
  let alice: ReturnType<typeof authed>;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    alice = authed(app, (await registerUser(app, 'alice')).token);
  });
  afterAll(async () => {
    await app.close();
  });

  it('adds, lists and deletes additional income', async () => {
    const created = await alice
      .post('/revenue/additional')
      .send({ year: 2026, month: 11, amount: 250, description: 'Freelance' })
      .expect(201);
    const id = (created.body as { id: string }).id;
    const list = await alice
      .get('/revenue/additional?year=2026&month=11')
      .expect(200);
    expect(list.body).toEqual([{ id, amount: 250, description: 'Freelance' }]);
    await alice.delete(`/revenue/additional/${id}`).expect(200);
  });

  it('validates the additional income body', async () => {
    for (const body of [
      { month: 11, amount: 10 },
      { year: 2026, month: 13, amount: 10 },
      { year: 2026, month: 11, amount: 'lots' },
      { year: 2026, month: 11, amount: -5 },
      { year: 2026, month: 11, amount: 10, extra: true },
    ]) {
      await alice.post('/revenue/additional').send(body).expect(400);
    }
  });

  it('validates year/month on the month queries instead of failing with 500', async () => {
    await alice.get('/revenue/additional').expect(400);
    await alice.get('/revenue/additional?year=2026&month=nope').expect(400);
    await alice.delete('/revenue?year=2026').expect(400);
  });
});
