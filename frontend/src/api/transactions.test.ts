import { describe, expect, it } from 'vitest';
import { transactionsQueryString } from './transactions';

describe('transactionsQueryString', () => {
  it('sends every filter that is set, including the search text', () => {
    const qs = new URLSearchParams(
      transactionsQueryString({
        search: 'coffee',
        accountId: 'a1',
        fromDate: '2026-11-01',
        toDate: '2026-11-30',
        page: 2,
        limit: 250,
        sortOrder: 'desc',
      }),
    );
    expect(Object.fromEntries(qs)).toEqual({
      search: 'coffee',
      accountId: 'a1',
      fromDate: '2026-11-01',
      toDate: '2026-11-30',
      page: '2',
      limit: '250',
      sortOrder: 'desc',
    });
  });

  it('leaves out empty filters and blank search', () => {
    expect(transactionsQueryString({ search: '   ', page: 1 })).toBe('page=1');
  });
});
