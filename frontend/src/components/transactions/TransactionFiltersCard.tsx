import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthLabel, monthOfRange, shiftMonth } from '@/lib/month-range';

type Account = { id: string; name: string };
type Category = { id: string; name: string };

type TransactionFiltersCardProps = {
  search: string;
  onSearchChange: (v: string) => void;
  accounts: Account[];
  categories: Category[];
  accountId: string;
  onAccountChange: (id: string) => void;
  categoryId: string;
  onCategoryChange: (id: string) => void;
  fromDate: string;
  onFromDateChange: (v: string) => void;
  toDate: string;
  onToDateChange: (v: string) => void;
  onMonthChange: (year: number, month: number) => void;
};

export function TransactionFiltersCard({
  search,
  onSearchChange,
  accounts,
  categories,
  accountId,
  onAccountChange,
  categoryId,
  onCategoryChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  onMonthChange,
}: TransactionFiltersCardProps) {
  const now = new Date();
  const thisMonth = { year: now.getFullYear(), month: now.getMonth() + 1 };
  const selected = monthOfRange(fromDate, toDate);
  // Arrows step from the selected month, or from the month the custom range starts in.
  const base =
    selected ??
    (/^\d{4}-\d{2}/.test(fromDate)
      ? { year: +fromDate.slice(0, 4), month: +fromDate.slice(5, 7) }
      : thisMonth);
  const [showMore, setShowMore] = useState(false);
  const activeExtras =
    Number(Boolean(accountId)) + Number(Boolean(categoryId)) + Number(!selected);

  const step = (delta: number) => {
    const next = shiftMonth(base.year, base.month, delta);
    onMonthChange(next.year, next.month);
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Filters</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={() => step(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[9.5rem] text-center font-medium" aria-live="polite">
            {selected ? monthLabel(selected.year, selected.month) : 'Custom dates'}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={() => step(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMonthChange(thisMonth.year, thisMonth.month)}
          >
            This month
          </Button>
        </div>
        <div className="grid gap-2 min-w-0 sm:col-span-2 lg:col-span-4">
          <Label htmlFor="transaction-search">Search</Label>
          <Input
            id="transaction-search"
            type="search"
            placeholder="Description, e.g. coffee"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        {/* On phones the account, category and date fields fold away behind a toggle. */}
        <Button
          variant="outline"
          size="sm"
          className="sm:hidden justify-self-start"
          aria-expanded={showMore}
          onClick={() => setShowMore((v) => !v)}
        >
          {showMore
            ? 'Fewer filters'
            : `More filters${activeExtras ? ` (${activeExtras} on)` : ''}`}
        </Button>
        <div className={showMore ? 'contents' : 'hidden sm:contents'}>
          <div className="grid gap-2 min-w-0">
            <Label>Account</Label>
            <Combobox
              options={accounts.map((a) => ({
                value: a.id,
                label: a.name,
              }))}
              value={accountId || null}
              onValueChange={(v) => onAccountChange(v ?? '')}
              placeholder="All accounts"
              allowEmpty
              emptyOption={{ value: null, label: 'All accounts' }}
              triggerClassName="w-full sm:w-[180px]"
              searchable={false}
            />
          </div>
          <div className="grid gap-2 min-w-0">
            <Label>Category</Label>
            <Combobox
              options={categories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              value={categoryId || null}
              onValueChange={(v) => onCategoryChange(v ?? '')}
              placeholder="All"
              allowEmpty
              emptyOption={{ value: null, label: 'All' }}
              triggerClassName="w-full sm:w-[180px]"
              searchable={false}
            />
          </div>
          <div className="grid gap-2 min-w-0">
            <Label>From date</Label>
            <DatePicker
              value={fromDate}
              onChange={onFromDateChange}
              triggerClassName="w-full min-w-0 sm:w-[160px]"
            />
          </div>
          <div className="grid gap-2 min-w-0">
            <Label>To date</Label>
            <DatePicker
              value={toDate}
              onChange={onToDateChange}
              triggerClassName="w-full min-w-0 sm:w-[160px]"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
