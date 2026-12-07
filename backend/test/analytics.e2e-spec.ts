import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

type Category = { id: string; name: string };
type Monthly = {
  totalSpend: number;
  byCategory: { name: string; total: number; previousTotal: number }[];
  uncategorizedCount: number;
  dataThrough: string | null;
};

describe('analytics (e2e)', () => {
  let app: TestApp;
  let alice: ReturnType<typeof authed>;
  let accountId: string;
  let cats: Record<string, string>;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    alice = authed(app, (await registerUser(app, 'alice')).token);
    accountId = (
      (
        await alice
          .post('/accounts')
          .send({ name: 'Card', type: 'credit_card' })
          .expect(201)
      ).body as { id: string }
    ).id;
    await alice.patch('/auth/me').send({ monthlyIncome: 6000 }).expect(200);
    const list = (await alice.get('/categories').expect(200))
      .body as Category[];
    cats = Object.fromEntries(list.map((c) => [c.name, c.id]));
  });
  afterAll(async () => {
    await app.close();
  });

  const addTx = async (body: Record<string, unknown>) =>
    (
      await alice
        .post('/transactions')
        .send({ accountId, type: 'debit', ...body })
        .expect(201)
    ).body as { id: string };

  const monthly = async (year: number, month: number) =>
    (
      await alice
        .get(`/analytics/monthly?year=${year}&month=${month}`)
        .expect(200)
    ).body as Monthly;

  it('reports last month next to each category', async () => {
    await addTx({
      date: '2026-10-10',
      description: 'A',
      amount: 25,
      categoryId: cats['Groceries'],
    });
    await addTx({
      date: '2026-11-05',
      description: 'B',
      amount: 40,
      categoryId: cats['Groceries'],
    });
    await addTx({
      date: '2026-11-06',
      description: 'C',
      amount: 12,
      categoryId: cats['Travel'],
    });

    const nov = await monthly(2026, 11);
    expect(nov.byCategory.find((c) => c.name === 'Groceries')).toMatchObject({
      total: 40,
      previousTotal: 25,
    });
    expect(nov.byCategory.find((c) => c.name === 'Travel')).toMatchObject({
      total: 12,
      previousTotal: 0,
    });
  });

  it('counts the month’s uncategorized rows and says how recent the data is', async () => {
    await addTx({ date: '2026-11-03', description: 'NO CATEGORY', amount: 5 });
    await addTx({
      date: '2026-11-04',
      description: 'UNCAT',
      amount: 10,
      categoryId: cats['Uncategorized'],
    });
    const omitted = await addTx({
      date: '2026-11-05',
      description: 'OMITTED',
      amount: 7,
    });
    await alice
      .patch(`/transactions/${omitted.id}`)
      .send({ isExcluded: true })
      .expect(200);
    await addTx({
      date: '2026-11-20',
      description: 'LATEST',
      amount: 3,
      categoryId: cats['Groceries'],
    });
    await addTx({ date: '2026-10-01', description: 'OCTOBER', amount: 3 });

    const nov = await monthly(2026, 11);
    expect(nov.uncategorizedCount).toBe(2);
    expect(nov.dataThrough).toBe('2026-11-20');
  });

  it('has no data date for a user without transactions', async () => {
    expect((await monthly(2026, 11)).dataThrough).toBeNull();
  });

  it('starts savings trends at the first month with transactions', async () => {
    await addTx({ date: '2026-10-10', description: 'FIRST', amount: 100 });
    await addTx({ date: '2026-11-10', description: 'SECOND', amount: 50 });
    const trends = (
      await alice
        .get('/analytics/trends?year=2026&month=11&months=12')
        .expect(200)
    ).body as { year: number; month: number; savings: number }[];
    expect(trends.map((p) => `${p.year}-${p.month}`)).toEqual([
      '2026-10',
      '2026-11',
    ]);
    expect(trends.map((p) => p.savings)).toEqual([5900, 5950]);
  });
});
