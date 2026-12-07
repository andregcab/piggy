import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

type Category = { id: string; name: string };
type Tx = {
  id: string;
  amount: string;
  myShare: string | null;
  category: { id: string; name: string } | null;
};

describe('accounts, transactions and analytics (e2e)', () => {
  let app: TestApp;
  let alice: ReturnType<typeof authed>;
  let bob: ReturnType<typeof authed>;
  let accountId: string;
  let cats: Record<string, string>;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    alice = authed(app, (await registerUser(app, 'alice')).token);
    bob = authed(app, (await registerUser(app, 'bob')).token);
    const acct = await alice
      .post('/accounts')
      .send({ name: 'Card', type: 'credit_card' })
      .expect(201);
    accountId = (acct.body as { id: string }).id;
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
    ).body as Tx;

  it('stores debits as negative amounts and lists them by date range', async () => {
    const tx = await addTx({
      date: '2026-11-05',
      description: 'Coffee',
      amount: 4.5,
    });
    expect(tx.amount).toBe('-4.5');
    const res = await alice
      .get('/transactions?fromDate=2026-11-01&toDate=2026-11-30')
      .expect(200);
    expect((res.body as { total: number }).total).toBe(1);
  });

  it('edits a transaction category', async () => {
    const tx = await addTx({
      date: '2026-11-05',
      description: 'Coffee',
      amount: 4.5,
    });
    const res = await alice
      .patch(`/transactions/${tx.id}`)
      .send({ categoryId: cats['Groceries'] })
      .expect(200);
    expect((res.body as Tx).category?.name).toBe('Groceries');
  });

  it("keeps users out of each other's data", async () => {
    const tx = await addTx({
      date: '2026-11-05',
      description: 'Coffee',
      amount: 4.5,
    });
    const res = await bob.get('/transactions').expect(200);
    expect((res.body as { total: number }).total).toBe(0);
    await bob.patch(`/transactions/${tx.id}`).send({ notes: 'x' }).expect(404);
    await bob.delete(`/transactions/${tx.id}`).expect(404);
    await bob.get(`/accounts/${accountId}`).expect(404);
  });

  it("rejects another user's category everywhere a category can be referenced", async () => {
    const bobCats = (await bob.get('/categories').expect(200))
      .body as Category[];
    const foreign = bobCats[0].id;
    const tx = await addTx({
      date: '2026-11-05',
      description: 'Coffee',
      amount: 4.5,
    });

    await alice
      .post('/transactions')
      .send({
        accountId,
        type: 'debit',
        date: '2026-11-05',
        description: 'X',
        amount: 1,
        categoryId: foreign,
      })
      .expect(400);
    await alice
      .patch(`/transactions/${tx.id}`)
      .send({ categoryId: foreign })
      .expect(400);
    await alice
      .put('/category-budgets')
      .send({ categoryId: foreign, amount: 100 })
      .expect(400);
    await alice
      .post('/expected-fixed-expenses')
      .send({ year: 2026, month: 11, categoryId: foreign, amount: 100 })
      .expect(400);

    // Own categories still work for all four.
    const own = cats['Groceries'];
    await alice
      .patch(`/transactions/${tx.id}`)
      .send({ categoryId: own })
      .expect(200);
    await alice
      .put('/category-budgets')
      .send({ categoryId: own, amount: 100 })
      .expect(200);
    await alice
      .post('/expected-fixed-expenses')
      .send({ year: 2026, month: 11, categoryId: own, amount: 100 })
      .expect(201);
    await alice
      .patch(`/transactions/${tx.id}`)
      .send({ categoryId: null })
      .expect(200);
  });

  it('sums monthly spending using myShare and skipping excluded rows', async () => {
    await addTx({
      date: '2026-11-05',
      description: 'Dinner',
      amount: 100,
      myShare: 40,
      categoryId: cats['Groceries'],
    });
    const excluded = await addTx({
      date: '2026-11-06',
      description: 'Reimbursed',
      amount: 70,
    });
    await alice
      .patch(`/transactions/${excluded.id}`)
      .send({ isExcluded: true })
      .expect(200);
    await addTx({ date: '2026-10-31', description: 'Last month', amount: 999 });

    const res = await alice
      .get('/analytics/monthly?year=2026&month=11')
      .expect(200);
    const body = res.body as {
      totalSpend: number;
      byCategory: { name: string; total: number }[];
    };
    expect(body.totalSpend).toBe(40);
    expect(body.byCategory.find((c) => c.name === 'Groceries')?.total).toBe(40);
  });
});
