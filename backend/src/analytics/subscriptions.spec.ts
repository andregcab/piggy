import { detectSubscriptions, type ChargeRow } from './subscriptions';

const charge = (
  date: string,
  description: string,
  amount: number,
): ChargeRow => ({
  date: new Date(`${date}T00:00:00Z`),
  description,
  amount,
  categoryName: null,
});

describe('detectSubscriptions', () => {
  it('ignores charges outside the four-month window', () => {
    const { items } = detectSubscriptions(
      [
        charge('2026-06-03', 'OLD SERVICE', 9),
        charge('2026-07-03', 'OLD SERVICE', 9),
      ],
      2026,
      11,
    );
    expect(items).toEqual([]);
  });

  it('allows small price changes but not amounts that vary like purchases', () => {
    const plan = detectSubscriptions(
      [charge('2026-10-03', 'PLAN', 10), charge('2026-11-03', 'PLAN', 10.8)],
      2026,
      11,
    );
    expect(plan.items).toHaveLength(1);
    const shop = detectSubscriptions(
      [charge('2026-10-03', 'SHOP', 10), charge('2026-11-03', 'SHOP', 11.5)],
      2026,
      11,
    );
    expect(shop.items).toEqual([]);
  });

  it('needs a Subscriptions category for more than one charge a month', () => {
    const rows = [
      charge('2026-10-03', 'FANCLUB', 6),
      charge('2026-10-05', 'FANCLUB', 2.5),
      charge('2026-11-03', 'FANCLUB', 6),
      charge('2026-11-05', 'FANCLUB', 2.5),
    ];
    expect(detectSubscriptions(rows, 2026, 11).items).toEqual([]);
    const filed = rows.map((r) => ({ ...r, categoryName: 'Subscriptions' }));
    expect(detectSubscriptions(filed, 2026, 11).items).toMatchObject([
      { name: 'FANCLUB', thisMonth: 8.5 },
    ]);
  });

  it('accepts a steady pair at the edge of the window', () => {
    const { items } = detectSubscriptions(
      [charge('2026-08-03', 'GYM', 50), charge('2026-11-03', 'GYM', 50)],
      2026,
      11,
    );
    expect(items).toMatchObject([
      { name: 'GYM', thisMonth: 50, previousMonth: 0, isNew: false },
    ]);
  });
});
