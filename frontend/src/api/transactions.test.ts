import { describe, expect, it, vi } from 'vitest';
import { api } from './client';
import { deleteTransactionsByDateRange, transactionsQueryString } from './transactions';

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

vi.mock('./client', () => ({ api: vi.fn() }));

it('uses the same filter scope for the list and confirmed deletion', async () => {
  const filters = {
    accountId: 'a1',
    categoryId: 'uncategorized',
    search: ' tea & coffee ',
    fromDate: '2026-12-01',
    toDate: '2026-12-31',
  };
  await deleteTransactionsByDateRange({ filters, expectedCount: 2 });
  expect(api).toHaveBeenCalledWith(
    `/transactions?${transactionsQueryString(filters)}&expectedCount=2`,
    { method: 'DELETE' },
  );
});
