import { collect, FeedError, samplePage, type Page } from './feed';

const now = new Date('2026-02-01T12:00:00Z');
const sample = samplePage(now, null, false, now);
const first = sample.changes[0];

describe('bank feed', () => {
  it('uses one fictional card for the initial activity and new purchases', () => {
    const newRows = samplePage(now, sample.cursor, true, now).changes;
    expect([
      ...new Set([...sample.changes, ...newRows].map((t) => t.account)),
    ]).toEqual(['Credit card •• 0284']);
  });
  it('restarts the full page sequence on mutation and upserts by ID', async () => {
    const pages: (Page | Error)[] = [
      { ...sample, cursor: 'broken', more: true },
      new FeedError('TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION'),
      { ...sample, changes: [first, first], cursor: 'next', more: true },
      {
        ...sample,
        changes: [{ ...first, cents: -40 }],
        removed: ['old'],
        cursor: 'end',
      },
    ];
    const seen: (string | null)[] = [];
    const result = await collect(
      [{ ...first, id: 'old' }],
      'start',
      (cursor) => {
        seen.push(cursor);
        const page = pages.shift()!;
        if (page instanceof Error) return Promise.reject(page);
        return Promise.resolve(page);
      },
    );
    expect(seen).toEqual(['start', 'broken', 'start', 'next']);
    expect(result.rows).toEqual([{ ...first, cents: -40 }]);
    expect(result.cursor).toBe('end');
  });

  it('posts a pending purchase once and keeps its date on later automatic updates', () => {
    const tomorrow = new Date('2026-02-02T12:00:00Z');
    const pending = samplePage(now, sample.cursor, true, now);
    const posted = samplePage(now, pending.cursor, false, tomorrow);
    expect(pending.changes[0].pending).toBe(true);
    expect(posted.changes).toContainEqual({
      ...pending.changes[0],
      pending: false,
    });
    expect(posted.changes).toHaveLength(2);
    expect(samplePage(now, posted.cursor, false, tomorrow).changes).toEqual([]);
  });

  it('leaves the saved data intact after a partial sync', async () => {
    const original = [first];
    await expect(
      collect(original, null, (cursor) =>
        cursor
          ? Promise.reject(new Error('interrupted'))
          : Promise.resolve({ ...sample, removed: [first.id], more: true }),
      ),
    ).rejects.toThrow('interrupted');
    expect(original).toEqual([first]);
  });
});
