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

  it('returns a full card window in cents, excluding checking, other users and adjacent dates', async () => {
    const path = '/transactions/card-activity?year=2026&month=11&accountId=';
    const checking = (
      await alice
        .post('/accounts')
        .send({ name: 'Joint', type: 'checking' })
        .expect(201)
    ).body as { id: string };
    await addTx({
      date: '2026-11-01',
      amount: 49.99,
      description: 'Market',
      myShare: 25,
    });
    await addTx({
      date: '2026-11-30T18:00:00Z',
      amount: 12,
      description: 'Refund',
      type: 'credit',
      myShare: 6,
    });
    await addTx({ date: '2026-12-01', amount: 10, description: 'Next month' });
    await addTx({ date: '2026-10-31', amount: 10, description: 'Last month' });
    await addTx({
      date: '2026-11-05',
      accountId: checking.id,
      description: 'Checking purchase',
      amount: 100,
    });
    const response = await alice.get(path + accountId).expect(200);
    expect(response.body).toMatchObject({
      owedCents: 0,
      rows: [
        expect.objectContaining({
          cents: 1200,
          myCents: 600,
          day: '2026-11-30',
        }),
        expect.objectContaining({
          cents: -4999,
          myCents: -2500,
          day: '2026-11-01',
        }),
      ],
    });
    await alice.get(path + checking.id).expect(404);
    await bob.get(path + accountId).expect(404);
    await alice.get(path).expect(400);
    await alice
      .get(path.replace('month=11', 'month=13') + accountId)
      .expect(400);
    const body = { year: 2026, month: 11, accountId, owedCents: 1701 };
    await bob.put('/transactions/card-activity').send(body).expect(404);
    await alice
      .put('/transactions/card-activity')
      .send({ ...body, owedCents: -5 })
      .expect(400);
    await alice.put('/transactions/card-activity').send(body).expect(200);
    expect((await alice.get(path + accountId)).body).toHaveProperty(
      'owedCents',
      1701,
    );
    expect(
      (await alice.get(path.replace('month=11', 'month=12') + accountId)).body,
    ).toHaveProperty('owedCents', 0);
  });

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

  it('deletes only the previewed matches, protecting against stale counts', async () => {
    const base = { date: '2026-11-05', amount: 8, description: 'Coffee' };
    await addTx({ ...base, categoryId: cats.Groceries });
    await addTx({ ...base, description: 'Tea', categoryId: cats.Groceries });
    await addTx({ ...base, categoryId: cats.Travel });
    const scope =
      '/transactions?fromDate=2026-11-01&toDate=2026-11-30' +
      '&search=coffee&categoryId=' +
      cats.Groceries +
      '&accountId=' +
      accountId;
    await alice.delete(scope + '&expectedCount=2').expect(409);
    await alice.delete(scope + '&expectedCount=1').expect(200, { deleted: 1 });
    expect((await alice.get('/transactions')).body).toMatchObject({ total: 2 });
  });

  it('reviews unassigned and Uncategorized rows in the chosen month, excluding omitted rows', async () => {
    const row = { date: '2026-11-10', description: 'Other', amount: 1 };
    await addTx(row);
    await addTx({ ...row, categoryId: cats.Uncategorized });
    await addTx({ ...row, categoryId: cats.Groceries });
    await addTx({ ...row, date: '2026-10-31' });
    const omitted = await addTx(row);
    await alice
      .patch('/transactions/' + omitted.id)
      .send({ isExcluded: true })
      .expect(200);
    const q = '?fromDate=2026-11-01&toDate=2026-11-30&categoryId=uncategorized';
    expect((await alice.get('/transactions' + q)).body).toMatchObject({
      total: 2,
    });
    await alice
      .delete('/transactions' + q + '&expectedCount=2')
      .expect(200, { deleted: 2 });
    expect((await alice.get('/transactions')).body).toMatchObject({ total: 3 });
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

  describe('month review', () => {
    const list = async (query: string) =>
      (await alice.get(`/transactions?${query}`).expect(200)).body as {
        items: { description: string }[];
        total: number;
        limit: number;
        sum: string;
      };

    it('"to" a date includes that whole day, also for rows stored after midnight', async () => {
      // Rows imported long ago were stored at local midnight Eastern (05:00 UTC).
      await addTx({
        date: '2026-11-30T05:00:00Z',
        description: 'LATE',
        amount: 1,
      });
      await addTx({ date: '2026-12-01', description: 'NEXT MONTH', amount: 1 });
      const nov = await list('fromDate=2026-11-01&toDate=2026-11-30');
      expect(nov.items.map((t) => t.description)).toEqual(['LATE']);

      const del = await alice
        .delete('/transactions?fromDate=2026-11-01&toDate=2026-11-30')
        .expect(200);
      expect((del.body as { deleted: number }).deleted).toBe(1);
    });

    it('searches descriptions, ignoring case', async () => {
      await addTx({
        date: '2026-11-05',
        description: 'TRANSIT*CITY PAYGO',
        amount: 3,
      });
      await addTx({
        date: '2026-11-06',
        description: 'SQ *NORTHSIDE COFFEE',
        amount: 4,
      });
      const found = await list('search=coffee');
      expect(found.items.map((t) => t.description)).toEqual([
        'SQ *NORTHSIDE COFFEE',
      ]);
    });

    it('totals the filtered rows using my share and skipping omitted rows', async () => {
      await addTx({
        date: '2026-11-05',
        description: 'DINNER',
        amount: 100,
        myShare: 40,
      });
      await addTx({ date: '2026-11-06', description: 'LUNCH', amount: 15 });
      const omitted = await addTx({
        date: '2026-11-07',
        description: 'GIFT',
        amount: 70,
      });
      await alice
        .patch(`/transactions/${omitted.id}`)
        .send({ isExcluded: true })
        .expect(200);
      await alice
        .post('/transactions')
        .send({
          accountId,
          type: 'credit',
          date: '2026-11-08',
          description: 'REFUND',
          amount: 5,
        })
        .expect(201);

      expect((await list('fromDate=2026-11-01&toDate=2026-11-30')).sum).toBe(
        '-50.00',
      );
      expect((await list('search=lunch')).sum).toBe('-15.00');
    });

    it('deletes a month for one account only when asked', async () => {
      const other = (
        (
          await alice
            .post('/accounts')
            .send({ name: 'Checking', type: 'checking' })
            .expect(201)
        ).body as { id: string }
      ).id;
      await addTx({ date: '2026-11-05', description: 'CARD', amount: 1 });
      await alice
        .post('/transactions')
        .send({
          accountId: other,
          type: 'debit',
          date: '2026-11-05',
          description: 'CHECKING',
          amount: 1,
        })
        .expect(201);

      const del = await alice
        .delete(
          `/transactions?fromDate=2026-11-01&toDate=2026-11-30&accountId=${accountId}`,
        )
        .expect(200);
      expect((del.body as { deleted: number }).deleted).toBe(1);
      expect(
        (await list('fromDate=2026-11-01&toDate=2026-11-30')).items.map(
          (t) => t.description,
        ),
      ).toEqual(['CHECKING']);
    });

    it('exports the filtered rows as CSV', async () => {
      await addTx({
        date: '2026-11-06',
        description: 'LUNCH, WITH "FRIENDS"',
        amount: 15,
        categoryId: cats['Groceries'],
      });
      await addTx({
        date: '2026-11-05',
        description: 'DINNER',
        amount: 100,
        myShare: 40,
      });
      const omitted = await addTx({
        date: '2026-11-07',
        description: '=HYPERLINK("x")',
        amount: 70,
      });
      await alice
        .patch(`/transactions/${omitted.id}`)
        .send({ isExcluded: true })
        .expect(200);
      await addTx({ date: '2026-12-01', description: 'NEXT MONTH', amount: 1 });

      const res = await alice
        .get('/transactions/export?fromDate=2026-11-01&toDate=2026-11-30')
        .expect(200)
        .expect('Content-Type', /text\/csv/);
      expect(res.headers['content-disposition']).toMatch(
        /attachment; filename="transactions/,
      );
      expect(res.text.trim().split('\n')).toEqual([
        'Date,Description,Amount,My share,Category,Account,Omitted,Notes',
        '2026-11-05,DINNER,-100.00,-40.00,,Card,no,',
        '2026-11-06,"LUNCH, WITH ""FRIENDS""",-15.00,,Groceries,Card,no,',
        `2026-11-07,"'=HYPERLINK(""x"")",-70.00,,,Card,yes,`,
      ]);
    });

    it('allows up to 250 rows per page', async () => {
      expect((await list('limit=250')).limit).toBe(250);
      expect((await list('limit=1000')).limit).toBe(250);
    });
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
