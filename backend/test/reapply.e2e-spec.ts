import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

type Category = { id: string; name: string };
type Tx = { id: string; category: { id: string; name: string } | null };

describe('re-apply categories (e2e)', () => {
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
    // Made-up merchant names so default category keywords can't interfere.
    await alice
      .post('/categories')
      .send({ name: 'Zz Coffee', keywords: ['zzqx'] })
      .expect(201);
    await alice
      .post('/categories')
      .send({ name: 'Zz Gold', keywords: ['zzqx gold'] })
      .expect(201);
    const list = (await alice.get('/categories').expect(200))
      .body as Category[];
    cats = Object.fromEntries(list.map((c) => [c.name, c.id]));
  });
  afterAll(async () => {
    await app.close();
  });

  const addTx = async (
    description: string,
    categoryId?: string,
    date = '2026-11-10',
  ) =>
    (
      (
        await alice
          .post('/transactions')
          .send({
            accountId,
            type: 'debit',
            date,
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

  const reapply = async () =>
    (
      await alice
        .post('/transactions/re-apply-categories?year=2026&month=11')
        .expect(201)
    ).body as { updated: number };

  it('never overwrites a category the user chose', async () => {
    const manual = await addTx('ZZQX 1', cats['Groceries']);
    await reapply();
    expect(await categoryOf(manual)).toBe('Groceries');
  });

  it('fills transactions with no category or Uncategorized', async () => {
    const none = await addTx('ZZQX 2');
    const uncategorized = await addTx('ZZQX 3', cats['Uncategorized']);
    const result = await reapply();
    expect(await categoryOf(none)).toBe('Zz Coffee');
    expect(await categoryOf(uncategorized)).toBe('Zz Coffee');
    expect(result.updated).toBe(2);
  });

  it('uses the longest matching keyword, like CSV import does', async () => {
    const gold = await addTx('ZZQX GOLD 9');
    await reapply();
    expect(await categoryOf(gold)).toBe('Zz Gold');
  });

  it('covers the whole month, including the 1st and the last day', async () => {
    const first = await addTx('ZZQX FIRST', undefined, '2026-11-01');
    const last = await addTx('ZZQX LAST', undefined, '2026-11-30');
    await reapply();
    expect(await categoryOf(first)).toBe('Zz Coffee');
    expect(await categoryOf(last)).toBe('Zz Coffee');
  });

  it('leaves rows alone when no keyword matches', async () => {
    const other = await addTx('QQQQ NOTHING', cats['Uncategorized']);
    expect((await reapply()).updated).toBe(0);
    expect(await categoryOf(other)).toBe('Uncategorized');
  });
});
