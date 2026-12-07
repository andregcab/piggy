import { merchantKey } from '../merchant-rules/merchant-key';

/** Months looked at, including the selected one. */
export const SUBSCRIPTION_WINDOW_MONTHS = 4;

export type ChargeRow = {
  date: Date;
  description: string;
  /** Positive cost (my share for splits). */
  amount: number;
  categoryName: string | null;
};

export type Subscription = {
  /** Most recent description for the merchant. */
  name: string;
  categoryName: string | null;
  thisMonth: number;
  previousMonth: number;
  lastCharged: string;
  /** Charged this month and not in the months before. */
  isNew: boolean;
  /** This month differs from last month by more than 5% and $0.50. */
  priceChanged: boolean;
};

const cents = (n: number) => Math.round(n * 100) / 100;
const monthIndex = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();

/**
 * Recurring charges in the window ending at (year, month). A merchant counts when it was charged in
 * at least two of the months, never more than three times a month (rules out subway taps and
 * coffee), with monthly totals within 1.5× of each other. Anything filed under a category named
 * "Subscriptions" this month counts too, so a new one shows up from its first charge.
 */
export function detectSubscriptions(
  rows: ChargeRow[],
  year: number,
  month: number,
): { items: Subscription[]; totalThisMonth: number } {
  const current = year * 12 + (month - 1);
  const first = current - (SUBSCRIPTION_WINDOW_MONTHS - 1);
  const byMerchant = new Map<string, ChargeRow[]>();
  for (const row of rows) {
    const i = monthIndex(row.date);
    if (i < first || i > current) continue;
    const key = merchantKey(row.description);
    byMerchant.set(key, [...(byMerchant.get(key) ?? []), row]);
  }

  const items: Subscription[] = [];
  for (const charges of byMerchant.values()) {
    const perMonth = new Map<number, { total: number; count: number }>();
    for (const c of charges) {
      const i = monthIndex(c.date);
      const m = perMonth.get(i) ?? { total: 0, count: 0 };
      perMonth.set(i, { total: m.total + c.amount, count: m.count + 1 });
    }
    const totals = [...perMonth.values()].map((m) => m.total);
    const steady =
      perMonth.size >= 2 &&
      [...perMonth.values()].every((m) => m.count <= 3) &&
      Math.max(...totals) <= 1.5 * Math.min(...totals);
    const filedAsSubscription = charges.some(
      (c) =>
        monthIndex(c.date) === current &&
        c.categoryName?.toLowerCase() === 'subscriptions',
    );
    if (!steady && !filedAsSubscription) continue;

    const latest = charges.reduce((a, b) => (b.date > a.date ? b : a));
    const thisMonth = cents(perMonth.get(current)?.total ?? 0);
    const previousMonth = cents(perMonth.get(current - 1)?.total ?? 0);
    items.push({
      name: latest.description,
      categoryName: latest.categoryName,
      thisMonth,
      previousMonth,
      lastCharged: latest.date.toISOString().slice(0, 10),
      isNew: thisMonth > 0 && [...perMonth.keys()].every((i) => i === current),
      priceChanged:
        thisMonth > 0 &&
        previousMonth > 0 &&
        Math.abs(thisMonth - previousMonth) >
          Math.max(0.5, 0.05 * previousMonth),
    });
  }
  items.sort(
    (a, b) => b.thisMonth - a.thisMonth || b.previousMonth - a.previousMonth,
  );
  return {
    items,
    totalThisMonth: cents(items.reduce((sum, s) => sum + s.thisMonth, 0)),
  };
}
