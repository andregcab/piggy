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

  it('rejects amounts that swing too much to be a plan', () => {
    const { items } = detectSubscriptions(
      [charge('2026-10-03', 'SHOP', 10), charge('2026-11-03', 'SHOP', 16)],
      2026,
      11,
    );
    expect(items).toEqual([]);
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
