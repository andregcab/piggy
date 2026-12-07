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
  description: string;
  category: { name: string } | null;
};
type Rule = { id: string; merchant: string; category: { name: string } };

describe('merchant rules (e2e)', () => {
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
    accountId = (
      (
        await alice
          .post('/accounts')
          .send({ name: 'Card', type: 'credit_card' })
          .expect(201)
      ).body as { id: string }
    ).id;
    const list = (await alice.get('/categories').expect(200))
      .body as Category[];
    cats = Object.fromEntries(list.map((c) => [c.name, c.id]));
  });
  afterAll(async () => {
    await app.close();
  });

  const addTx = async (description: string, categoryId?: string) =>
    (
      (
        await alice
          .post('/transactions')
          .send({
            accountId,
            type: 'debit',
            date: '2026-11-10',
            description,
            amount: 5,
            ...(categoryId && { categoryId }),
          })
          .expect(201)
      ).body as Tx
    ).id;

  const categoryOf = async (id: string) => {
    const res = await alice
      .get('/transactions?fromDate=2026-11-01&toDate=2026-11-30&limit=100')
      .expect(200);
    return (res.body as { items: Tx[] }).items.find((t) => t.id === id)
      ?.category?.name;
  };

  const remember = (body: Record<string, unknown>) =>
    alice.post('/merchant-rules').send(body);

  it('remembers a merchant and files its similar uncategorized transactions', async () => {
    const source = await addTx('BEANERY STORE 10101', cats['Uncategorized']);
    const sibling = await addTx('BEANERY STORE 22222');
    const chosen = await addTx('BEANERY STORE 33333', cats['Groceries']);
    const omitted = await addTx('BEANERY STORE 44444', cats['Uncategorized']);
    await alice
      .patch(`/transactions/${omitted}`)
      .send({ isExcluded: true })
      .expect(200);
    const other = await addTx('OTHER CAFE', cats['Uncategorized']);

    const res = await remember({
      transactionId: source,
      categoryId: cats['Restaurants'],
      applyToSimilar: true,
    }).expect(201);
    expect(res.body).toMatchObject({
      rule: { merchant: 'beanery store', category: { name: 'Restaurants' } },
      updated: 2,
    });
    expect(await categoryOf(source)).toBe('Restaurants');
    expect(await categoryOf(sibling)).toBe('Restaurants');
    expect(await categoryOf(chosen)).toBe('Groceries');
    expect(await categoryOf(omitted)).toBe('Uncategorized');
    expect(await categoryOf(other)).toBe('Uncategorized');
  });

  it('applies rules on import, ahead of keywords and the bank category', async () => {
    const source = await addTx('BEANERY STORE 10101');
    await remember({
      transactionId: source,
      categoryId: cats['Restaurants'],
    }).expect(201);

    const csv = [
      'Transaction Date,Post Date,Description,Category,Type,Amount,Memo',
      '11/20/2026,11/20/2026,BEANERY STORE 55555,Shopping,Sale,-5.75,',
    ].join('\n');
    await alice
      .post('/imports')
      .field('accountId', accountId)
      .attach('file', Buffer.from(csv), 'a.csv')
      .expect(201);
    const res = await alice
      .get('/transactions?search=55555&limit=10')
      .expect(200);
    expect((res.body as { items: Tx[] }).items[0].category?.name).toBe(
      'Restaurants',
    );
  });

  it('applies rules when re-applying categories', async () => {
    const source = await addTx('TST* ORBIT');
    const later = await addTx('TST*ORBIT', cats['Uncategorized']);
    await remember({
      transactionId: source,
      categoryId: cats['Restaurants'],
    }).expect(201);
    await alice
      .post('/transactions/re-apply-categories?year=2026&month=11')
      .expect(201);
    expect(await categoryOf(later)).toBe('Restaurants');
  });

  it('lists and deletes rules', async () => {
    const source = await addTx('SQ *NORTHSIDE COFFEE');
    await remember({
      transactionId: source,
      categoryId: cats['Restaurants'],
    }).expect(201);
    const rules = (await alice.get('/merchant-rules').expect(200))
      .body as Rule[];
    expect(rules).toMatchObject([
      { merchant: 'northside coffee', category: { name: 'Restaurants' } },
    ]);
    await alice.delete(`/merchant-rules/${rules[0].id}`).expect(200);
    expect((await alice.get('/merchant-rules').expect(200)).body).toEqual([]);
    await alice.delete(`/merchant-rules/${rules[0].id}`).expect(404);
  });

  it("keeps users out of each other's transactions and rules", async () => {
    const source = await addTx('SQ *NORTHSIDE COFFEE');
    const bobCats = (await bob.get('/categories').expect(200))
      .body as Category[];
    await bob
      .post('/merchant-rules')
      .send({ transactionId: source, categoryId: bobCats[0].id })
      .expect(404);
    await remember({
      transactionId: source,
      categoryId: bobCats[0].id,
    }).expect(400);
    await remember({
      transactionId: source,
      categoryId: cats['Restaurants'],
    }).expect(201);
    const rule = (
      (await alice.get('/merchant-rules').expect(200)).body as Rule[]
    )[0];
    await bob.delete(`/merchant-rules/${rule.id}`).expect(404);
  });

  it('removes a category’s rules when the category is deleted', async () => {
    const custom = (
      (
        await alice
          .post('/categories')
          .send({ name: 'Coffee', keywords: [] })
          .expect(201)
      ).body as Category
    ).id;
    const source = await addTx('SQ *NORTHSIDE COFFEE');
    await remember({ transactionId: source, categoryId: custom }).expect(201);
    await alice.delete(`/categories/${custom}`).expect(200);
    expect((await alice.get('/merchant-rules').expect(200)).body).toEqual([]);
  });
});
