import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

type Category = { id: string; name: string };
type Subscription = {
  name: string;
  thisMonth: number;
  previousMonth: number;
  isNew: boolean;
  priceChanged: boolean;
};
type Subscriptions = { items: Subscription[]; totalThisMonth: number };

describe('subscriptions (e2e)', () => {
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
    const list = (await alice.get('/categories').expect(200))
      .body as Category[];
    cats = Object.fromEntries(list.map((c) => [c.name, c.id]));
  });
  afterAll(async () => {
    await app.close();
  });

  const add = async (
    date: string,
    description: string,
    amount: number,
    extra: Record<string, unknown> = {},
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
            amount,
            ...extra,
          })
          .expect(201)
      ).body as { id: string }
    ).id;

  it('finds steady recurring charges and flags new ones and price changes', async () => {
    for (const m of ['08', '09', '10', '11'])
      await add(`2026-${m}-03`, 'VIDEOFLIX.COM', 15.49);
    await add('2026-09-12', 'STREAMTUNES', 11.99);
    await add('2026-10-12', 'STREAMTUNES', 11.99);
    await add('2026-11-12', 'STREAMTUNES', 12.99);
    // Two memberships a month: only counts because it's filed under Subscriptions.
    for (const m of ['10', '11']) {
      const sub = { categoryId: cats['Subscriptions'] };
      await add(`2026-${m}-02`, 'FANCLUB* Membership', 6, sub);
      await add(`2026-${m}-05`, 'FANCLUB* Membership', 2.5, sub);
    }
    await add('2026-11-20', 'NEWAPP', 4.99, {
      categoryId: cats['Subscriptions'],
    });

    // Not subscriptions: too frequent, a one-off, an omitted charge, a weekly shop,
    // a café visited once a month for different amounts, rides twice a month.
    await add('2026-10-14', 'SQ *NORTHSIDE COFFEE', 18.2);
    await add('2026-11-01', 'SQ *NORTHSIDE COFFEE', 26.5);
    for (const m of ['10', '11']) {
      await add(`2026-${m}-09`, 'CABCO *RIDE', 14);
      await add(`2026-${m}-21`, 'CABCO *RIDE', 9.5);
    }
    for (const m of ['10', '11'])
      for (let d = 1; d <= 9; d++)
        await add(`2026-${m}-0${d}`, 'TRANSIT*CITY PAYGO', 3);
    await add('2026-10-15', 'BIG TV PURCHASE', 500);
    for (const m of ['10', '11']) {
      const id = await add(`2026-${m}-08`, 'GYM REIMBURSED', 50);
      await alice
        .patch(`/transactions/${id}`)
        .send({ isExcluded: true })
        .expect(200);
    }
    for (const m of ['10', '11'])
      for (const d of ['04', '11', '18', '25'])
        await add(`2026-${m}-${d}`, 'GROCERY STORE', 40 + Number(d));

    const res = (
      await alice.get('/analytics/subscriptions?year=2026&month=11').expect(200)
    ).body as Subscriptions;

    const byName = Object.fromEntries(res.items.map((s) => [s.name, s]));
    expect(Object.keys(byName).sort()).toEqual(
      ['VIDEOFLIX.COM', 'NEWAPP', 'FANCLUB* Membership', 'STREAMTUNES'].sort(),
    );
    expect(byName['VIDEOFLIX.COM']).toMatchObject({
      thisMonth: 15.49,
      priceChanged: false,
      isNew: false,
    });
    expect(byName['STREAMTUNES']).toMatchObject({
      thisMonth: 12.99,
      previousMonth: 11.99,
      priceChanged: true,
    });
    expect(byName['FANCLUB* Membership']).toMatchObject({
      thisMonth: 8.5,
      priceChanged: false,
    });
    expect(byName['NEWAPP']).toMatchObject({ thisMonth: 4.99, isNew: true });
    expect(res.totalThisMonth).toBe(41.97);
  });

  it('lists a Subscriptions-category charge from last month as not charged yet', async () => {
    await add('2026-10-13', 'GOOGLE *Wallpaper App', 3.99, {
      categoryId: cats['Subscriptions'],
    });
    const res = (
      await alice.get('/analytics/subscriptions?year=2026&month=11').expect(200)
    ).body as Subscriptions;
    expect(res.items).toMatchObject([
      { name: 'GOOGLE *Wallpaper App', thisMonth: 0, previousMonth: 3.99 },
    ]);
  });

  it('lists a recurring charge that has not come in yet this month', async () => {
    await add('2026-09-28', 'PHONECO', 45);
    await add('2026-10-28', 'PHONECO', 45);
    const res = (
      await alice.get('/analytics/subscriptions?year=2026&month=11').expect(200)
    ).body as Subscriptions;
    expect(res.items).toMatchObject([
      { name: 'PHONECO', thisMonth: 0, previousMonth: 45 },
    ]);
    expect(res.totalThisMonth).toBe(0);
  });
});
