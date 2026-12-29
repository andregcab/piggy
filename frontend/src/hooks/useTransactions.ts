import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getTransactions, getMonthRangeFor } from '@/api/transactions';
import { useUserPreferences } from '@/hooks/useUserPreferences';

export function useTransactions() {
  const {
    transactionsPerPage: limit,
    setTransactionsPerPage,
    transactionsSortOrder: sortOrder,
    setTransactionsSortOrder: setTransactionsSortOrderPref,
    transactionsFromDate,
    transactionsToDate,
    setTransactionsDateRange,
  } = useUserPreferences();

  const [params, setParams] = useSearchParams();
  const review = params.get('review');
  const reviewRange =
    review && /^\d{4}-(0[1-9]|1[0-2])$/.test(review)
      ? getMonthRangeFor(Number(review.slice(0, 4)), Number(review.slice(5)))
      : null;
  const fromDate = reviewRange?.from ?? transactionsFromDate;
  const toDate = reviewRange?.to ?? transactionsToDate;
  const [accountId, selectAccount] = useState('');
  const [category, selectCategory] = useState('');
  const categoryId = reviewRange ? 'uncategorized' : category;
  const [page, setPage] = useState(1);

  function setAccountId(id: string) {
    selectAccount(id);
    setPage(1);
  }

  function setCategoryId(id: string) {
    if (reviewRange) {
      setTransactionsDateRange(fromDate, toDate);
      setParams({}, { replace: true });
    }
    selectCategory(id);
    setPage(1);
  }

  const [search, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  const setSearch = (v: string) => {
    setSearchText(v);
    setPage(1);
  };
  const setSortOrder = (
    next: 'asc' | 'desc' | ((prev: 'asc' | 'desc') => 'asc' | 'desc'),
  ) => {
    const resolved = typeof next === 'function' ? next(sortOrder) : next;
    setTransactionsSortOrderPref(resolved);
    setPage(1);
  };

  function setRange(from: string, to: string) {
    if (reviewRange) {
      selectCategory('uncategorized');
      setParams({}, { replace: true });
    }
    setTransactionsDateRange(from, to);
    setPage(1);
  }
  const setFromDate = (value: string) => setRange(value, toDate);
  const setToDate = (value: string) => setRange(fromDate, value);
  const setMonth = (year: number, month: number) => {
    const { from, to } = getMonthRangeFor(year, month);
    setRange(from, to);
  };

  const filters = { search: debouncedSearch, accountId, categoryId, fromDate, toDate };
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['transactions', filters, page, limit, sortOrder],
    queryFn: () => getTransactions({ ...filters, page, limit, sortOrder }),
  });

  const handleLimitChange = (next: 25 | 50 | 100 | 250) => {
    setTransactionsPerPage(next);
    setPage(1);
  };

  const total = data?.total ?? 0;
  const sum = data?.sum ?? '0.00';
  const items = data?.items ?? [];
  const totalPages = Math.ceil(total / limit);

  // Editing or removing the last match on a page can shrink the result set.
  if (data && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages));

  return {
    filters,
    searchPending: debouncedSearch !== search.trim(),
    isError,
    refetch,
    clearDates: () => setRange('', ''),
    accountId,
    setAccountId,
    categoryId,
    setCategoryId,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    setMonth,
    page,
    setPage,
    limit,
    setLimit: handleLimitChange,
    sortOrder,
    setSortOrder,
    isLoading,
    items,
    total,
    sum,
    totalPages,
    search,
    setSearch,
  };
}
