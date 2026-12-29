import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import type { useTransactions } from '@/hooks/useTransactions';
import { monthLabel, monthOfRange, shiftMonth } from '@/lib/month-range';

type Option = { id: string; name: string };

export function TransactionFiltersCard({
  state,
  accounts,
  categories,
  actions,
}: {
  state: ReturnType<typeof useTransactions>;
  accounts: Option[];
  categories: Option[];
  actions: ReactNode;
}) {
  const {
    accountId,
    categoryId,
    fromDate,
    toDate,
    setMonth,
    setAccountId,
    setCategoryId,
  } = state;
  const [expanded, setExpanded] = useState(false);
  const now = new Date();
  const today = { year: now.getFullYear(), month: now.getMonth() + 1 };
  const month = monthOfRange(fromDate, toDate);
  const base =
    month ??
    (fromDate
      ? { year: Number(fromDate.slice(0, 4)), month: Number(fromDate.slice(5, 7)) }
      : today);
  function step(delta: number) {
    const next = shiftMonth(base.year, base.month, delta);
    setMonth(next.year, next.month);
  }
  const options = (rows: Option[]) =>
    rows.map(({ id, name }) => ({ value: id, label: name }));
  const chip = 'h-8 max-w-full rounded-full bg-accent px-3 text-xs';
  return (
    <section aria-label="Transaction filters" className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2"
            aria-label="Previous month"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </Button>
          <span
            className="text-center text-[15px] font-semibold min-w-20 sm:min-w-32"
            aria-live="polite"
          >
            {month ? (
              <>
                <span className="sm:hidden">
                  {monthLabel(month.year, month.month).slice(0, 3)} {month.year}
                </span>
                <span className="hidden sm:inline">
                  {monthLabel(month.year, month.month)}
                </span>
              </>
            ) : fromDate || toDate ? (
              'Custom dates'
            ) : (
              'All dates'
            )}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next month"
            onClick={() => step(1)}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="relative order-last w-full md:order-none md:mx-3 md:flex-1">
          <Search
            aria-hidden
            className="absolute left-3 top-3 size-4 text-muted-foreground"
          />
          <Input
            id="transaction-search"
            aria-label="Search transactions"
            type="search"
            placeholder="Search transactions"
            value={state.search}
            onChange={(e) => state.setSearch(e.target.value)}
            className="h-10 bg-card pl-10 shadow-none"
          />
        </div>
        <Button
          variant="outline"
          className="ml-auto h-10 px-3"
          aria-label="Filters"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal />
          <span className="hidden min-[355px]:inline">Filters</span>
        </Button>
        {actions}
      </div>
      {expanded && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl border bg-card p-4 lg:grid-cols-4">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="filter-account">Account</Label>
            <Combobox
              id="filter-account"
              options={options(accounts)}
              value={accountId || null}
              onValueChange={(v) => setAccountId(v ?? '')}
              allowEmpty
              emptyOption={{ value: null, label: 'All accounts' }}
              searchable={false}
            />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="filter-category">Category</Label>
            <Combobox
              id="filter-category"
              options={options(categories)}
              value={categoryId || null}
              onValueChange={(v) => setCategoryId(v ?? '')}
              allowEmpty
              emptyOption={{ value: null, label: 'All categories' }}
              searchable={false}
            />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="filter-from">From date</Label>
            <DatePicker
              id="filter-from"
              value={fromDate}
              onChange={state.setFromDate}
            />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="filter-to">To date</Label>
            <DatePicker id="filter-to" value={toDate} onChange={state.setToDate} />
          </div>
          <div className="col-span-full flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setMonth(today.year, today.month)}
            >
              This month
            </Button>
            <Button size="sm" variant="ghost" onClick={state.clearDates}>
              All dates
            </Button>
          </div>
        </div>
      )}
      {(categoryId || accountId || (!month && (fromDate || toDate))) && (
        <div className="flex flex-wrap gap-2">
          {accountId && (
            <Button variant="ghost" className={chip} onClick={() => setAccountId('')}>
              <span className="truncate">
                {accounts.find((a) => a.id === accountId)?.name ?? 'Account'}
              </span>
              <X />
              <span className="sr-only">Clear account</span>
            </Button>
          )}
          {categoryId && (
            <Button variant="ghost" className={chip} onClick={() => setCategoryId('')}>
              <span className="truncate">
                {categories.find((c) => c.id === categoryId)?.name ?? 'Category'}
              </span>
              <X />
              <span className="sr-only">Clear category</span>
            </Button>
          )}
          {!month && (fromDate || toDate) && (
            <Button variant="ghost" className={chip} onClick={state.clearDates}>
              {fromDate || 'Start'} – {toDate || 'End'}
              <X />
              <span className="sr-only">Clear dates</span>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
