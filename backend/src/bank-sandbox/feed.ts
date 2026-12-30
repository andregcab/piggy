// Only these display fields survive normalization. Keep full provider payloads out of storage.
export type Entry = {
  id: string;
  account: string;
  name: string;
  day: string;
  cents: number;
  pending: boolean;
};

export type Page = {
  changes: Entry[];
  removed: string[];
  cursor: string;
  more: boolean;
  waiting?: boolean;
};

export class FeedError extends Error {}

export async function collect(
  previous: Entry[],
  cursor: string | null,
  fetchPage: (cursor: string | null) => Promise<Page>,
) {
  // On a pagination mutation discard every staged change and restart from the saved cursor.
  for (let attempt = 0; attempt < 3; attempt++) {
    const rows = new Map(previous.map((row) => [row.id, row]));
    let next = cursor;
    try {
      for (let i = 0; i < 20; i++) {
        const page = await fetchPage(next);
        for (const id of page.removed) rows.delete(id);
        for (const entry of page.changes) rows.set(entry.id, entry);
        if (!page.more) {
          return {
            rows: [...rows.values()].sort(
              (a, b) =>
                b.day.localeCompare(a.day) ||
                Number(b.pending) - Number(a.pending) ||
                b.id.localeCompare(a.id, 'en', { numeric: true }),
            ),
            cursor: page.cursor,
            waiting: page.waiting ?? false,
          };
        }
        if (!page.cursor || next === page.cursor)
          throw new FeedError('INVALID_CURSOR');
        next = page.cursor;
      }
      throw new FeedError('PREVIEW_LIMIT');
    } catch (error) {
      if (
        !(
          error instanceof FeedError &&
          error.message === 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION'
        )
      )
        throw error;
    }
  }
  throw new FeedError('RETRY_LATER');
}

const dayMs = 86_400_000;
const merchants: [string, number][] = [
  ['Maple Street Market', -5632],
  ['Corner Bakery', -875],
  ['City Transit', -290],
  ['Elm Street Books', -1760],
  ['Oak Pharmacy', -1240],
  ['Pine & Co. refund', 2450],
  ['Direct deposit', 158400],
];

// Deterministic fictional bank. Replaying a statement must never duplicate a purchase.
export function samplePage(
  start: Date,
  cursor: string | null,
  purchase: boolean,
  now = new Date(),
): Page {
  const changes: Entry[] = [];
  function entry(id: string, date: Date, index: number): Entry {
    const [name, cents] = merchants[index % merchants.length];
    return {
      id,
      day: date.toISOString().slice(0, 10),
      account: index % 2 ? 'Credit card •• 0284' : 'Checking •• 1052',
      name,
      cents,
      pending: false,
    };
  }
  if (!cursor) {
    for (let i = 0; i < 7; i++)
      changes.push(
        entry('seed-' + i, new Date(start.getTime() - dayMs * i), i),
      );
  }
  const [lastDay, sequence] = cursor
    ? cursor.split(':').map(Number)
    : [Math.floor(start.getTime() / dayMs), 0];
  const today = Math.floor(now.getTime() / dayMs);
  for (let d = Math.max(today - 89, lastDay + 1); d <= today; d++)
    changes.unshift(entry('day-' + d, new Date(d * dayMs), d));
  const pendingNames = ['Willow Coffee', 'Garden Market', 'City Museum'];
  const testPurchase = (n: number, date: Date) => ({
    ...entry('purchase-' + n, date, n % 5),
    name: pendingNames[n % 3],
    cents: [-545, -2315, -1800][n % 3],
  });
  if (purchase)
    changes.unshift({
      ...testPurchase(sequence, now),
      pending: true,
    });
  const outstanding = cursor?.split(':')[2] === '1';
  if (outstanding)
    changes.push(testPurchase(sequence - 1, new Date(lastDay * dayMs)));
  return {
    changes,
    removed: [],
    more: false,
    cursor: [today, sequence + Number(purchase), Number(purchase)].join(':'),
  };
}
