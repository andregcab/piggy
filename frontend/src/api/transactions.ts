import { api, apiDownload } from '@/api/client';
import type { TransactionRow, TransactionsResponse } from '@/types';

export type TransactionSortOrder = 'asc' | 'desc';

export type TransactionQuery = {
  search?: string;
  accountId?: string;
  categoryId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
  sortOrder?: TransactionSortOrder;
};

/** Query string for GET /transactions; empty filters and blank search are left out. */
export function transactionsQueryString(params: TransactionQuery): string {
  const sp = new URLSearchParams();
  const search = params.search?.trim();
  if (search) sp.set('search', search);
  if (params.accountId) sp.set('accountId', params.accountId);
  if (params.categoryId) sp.set('categoryId', params.categoryId);
  if (params.fromDate) sp.set('fromDate', params.fromDate);
  if (params.toDate) sp.set('toDate', params.toDate);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
  return sp.toString();
}

export async function getTransactions(
  params: TransactionQuery,
): Promise<TransactionsResponse> {
  return api<TransactionsResponse>(`/transactions?${transactionsQueryString(params)}`);
}

export async function updateTransaction(
  id: string,
  body: {
    date?: string;
    description?: string;
    categoryId?: string | null;
    notes?: string | null;
    isExcluded?: boolean;
    type?: 'debit' | 'credit';
    amount?: number;
    myShare?: number | null;
  },
) {
  return api<TransactionRow>(`/transactions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function deleteTransaction(id: string) {
  return api(`/transactions/${id}`, { method: 'DELETE' });
}

export async function createTransaction(body: {
  accountId: string;
  date: string;
  description: string;
  amount: number;
  myShare?: number;
  type: 'debit' | 'credit';
  categoryId?: string | null;
  notes?: string | null;
}) {
  return api<TransactionRow>('/transactions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export type TransactionScope = Pick<
  TransactionQuery,
  'search' | 'accountId' | 'categoryId'
> & {
  fromDate: string;
  toDate: string;
};

export async function deleteTransactionsByDateRange({
  filters,
  expectedCount,
}: {
  filters: TransactionScope;
  expectedCount: number;
}) {
  const sp = new URLSearchParams(transactionsQueryString(filters));
  sp.set('expectedCount', String(expectedCount));
  return api<{ deleted: number }>(`/transactions?${sp}`, { method: 'DELETE' });
}

/** Returns a given month's date range in YYYY-MM-DD format */
export function getMonthRangeFor(
  year: number,
  month: number,
): {
  from: string;
  to: string;
} {
  const m = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();
  return {
    from: `${year}-${m}-01`,
    to: `${year}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** Download the filtered transactions (no paging) as a CSV file. */
export async function downloadTransactionsCsv(
  params: Omit<TransactionQuery, 'page' | 'limit' | 'sortOrder'>,
): Promise<void> {
  return apiDownload(
    `/transactions/export?${transactionsQueryString(params)}`,
    'transactions.csv',
  );
}
