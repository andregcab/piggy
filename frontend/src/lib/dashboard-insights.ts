import { formatCurrency } from '@/lib/transaction-utils';

/** Short comparison with the same category last month, e.g. "▲ $15.00 vs last month". */
export function changeVsLastMonth(total: number, previous: number): string | null {
  if (previous <= 0 && total <= 0) return null;
  if (previous <= 0) return 'none last month';
  const diff = total - previous;
  if (Math.abs(diff) < 0.005) return 'same as last month';
  return `${diff > 0 ? '▲' : '▼'} ${formatCurrency(Math.abs(diff))} vs last month`;
}

/** "Data through Nov 30, 2026 · 2 uncategorized", or null when there are no transactions. */
export function freshnessLine(
  dataThrough: string | null,
  uncategorizedCount: number,
): string | null {
  if (!dataThrough) return null;
  const date = new Date(`${dataThrough}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const tail =
    uncategorizedCount === 0
      ? 'everything categorized'
      : `${uncategorizedCount} uncategorized`;
  return `Data through ${date} · ${tail}`;
}

/**
 * What a fixed bill shows for the month. With real spending, that's the actual total; without any
 * (rent paid from an account piggy doesn't track, a gym billed later), the amount entered for the
 * month stands in and is marked planned so it isn't mistaken for money spent.
 */
export function fixedBillAmounts(
  actual: number,
  expectedAmount: number,
): { total: number; budget: number; planned: boolean; over: boolean } {
  const planned = actual <= 0 && expectedAmount > 0;
  const total = planned ? expectedAmount : actual;
  return { total, budget: expectedAmount, planned, over: expectedAmount > 0 && total > expectedAmount };
}
