import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Copy,
  CreditCard,
  Pencil,
  Search,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { useAccounts } from '@/hooks/useAccounts';
import { useTransactionMutations } from '@/hooks/useTransactionMutations';
import { useLocalCalendarMonth } from '@/hooks/useLocalCalendarMonth';
import { useDashboardData } from '@/hooks/useDashboardData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { MonthYearPicker } from '@/components/MonthYearPicker';
import { formatCurrency, halfShare } from '@/lib/transaction-utils';
import {
  reconcile,
  reconciliationText,
  settlement,
  savingsEstimate,
  type CardEntry,
} from '@/lib/reconciliation';
import { cn } from '@/lib/utils';

const money = (cents: number) => formatCurrency(cents / 100);
const dayLabel = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
const filters = ['All', 'Personal', 'Split', 'Omitted'] as const;
type Choice = Exclude<(typeof filters)[number], 'All'>;
type MonthData = { owedCents: number; rows: CardEntry[] };
const endpoint = '/transactions/card-activity';

export function Reconcile() {
  const [params, setParams] = useSearchParams();
  const current = useLocalCalendarMonth();
  const requested = params.get('month') ?? '';
  const { year, month } = /^20\d\d-(0[1-9]|1[0-2])$/.test(requested)
    ? { year: Number(requested.slice(0, 4)), month: Number(requested.slice(5)) }
    : current;
  const accounts = useAccounts();
  const cards =
    accounts.data?.filter((a) => /^credit[ _]card$/i.test(a.type ?? '')) ?? [];
  const card =
    cards.find((c) => c.isDefault) ??
    (cards.length === 1 ? cards[0] : undefined);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={16} />
        Dashboard
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Reconcile card</h1>
          {card && (
            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <CreditCard size={16} />
              {card.name} · By posting date
            </p>
          )}
        </div>
        <MonthYearPicker
          year={year}
          month={month}
          currentYear={current.year}
          currentMonth={current.month}
          onJumpToCurrent={() => setParams({}, { replace: true })}
          onChange={(y, m) =>
            setParams(
              { month: y + '-' + String(m).padStart(2, '0') },
              { replace: true },
            )
          }
        />
      </div>
      {accounts.isLoading ? (
        <p>Loading card…</p>
      ) : accounts.isError ? (
        <Button variant="outline" onClick={() => void accounts.refetch()}>
          Retry loading accounts
        </Button>
      ) : !card ? (
        <Card className="p-5">
          Choose a default credit card in{' '}
          <Link className="text-primary underline" to="/accounts">
            Accounts
          </Link>{' '}
          to start reconciling.
        </Card>
      ) : (
        <CardMonth
          key={card.id + year + '-' + month}
          accountId={card.id}
          year={year}
          month={month}
        />
      )}
    </div>
  );
}

function Line({ label, amount }: { label: string; amount: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <strong className="tabular-nums font-semibold">{money(amount)}</strong>
    </div>
  );
}

function CardMonth({
  accountId,
  year,
  month,
}: {
  accountId: string;
  year: number;
  month: number;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const client = useQueryClient();
  const { updateMutation } = useTransactionMutations();
  const dashboard = useDashboardData(year, month);
  const key = ['transactions', 'card-activity', accountId, year, month];
  const activity = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      api<MonthData>(
        endpoint +
          '?' +
          new URLSearchParams({
            accountId,
            year: String(year),
            month: String(month),
          }),
        { signal },
      ),
  });
  const save = useMutation({
    mutationFn: (owedCents: number) =>
      api<{ owedCents: number }>(endpoint, {
        method: 'PUT',
        body: JSON.stringify({ accountId, year, month, owedCents }),
      }),
    onSuccess: ({ owedCents }) => {
      client.setQueryData<MonthData>(key, (d) => d && { ...d, owedCents });
      setDraft(null);
      void client.invalidateQueries({ queryKey: key });
    },
    onError: () => toast.error('Couldn’t save this amount. Try again.'),
  });
  if (activity.isError)
    return (
      <p role="alert">
        Couldn’t load the card.{' '}
        <button className="underline" onClick={() => void activity.refetch()}>
          Retry
        </button>
      </p>
    );
  if (!activity.data) return <p role="status">Loading card activity…</p>;
  const { owedCents, rows } = activity.data;
  const report = reconcile(rows);
  const { net, label } = settlement(report.other, owedCents);
  const income = Math.round((dashboard.data?.totalRevenue ?? 0) * 100);
  const { cardCosts, fixed, remaining } = savingsEstimate(
    report,
    income,
    dashboard.fixedCategories,
    owedCents,
  );
  const busy =
    activity.isFetching || updateMutation.isPending || save.isPending;
  const monthTitle = new Date(year, month - 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const visible = report.rows.filter(
    (row) =>
      (filter === 'All' ||
        (filter === 'Split' && row.shared) ||
        (filter === 'Personal' &&
          !row.excluded &&
          !row.shared &&
          !row.invalid) ||
        (filter === 'Omitted' && row.fromShared)) &&
      row.description.toLowerCase().includes(search.trim().toLowerCase()),
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        reconciliationText(monthTitle, report, owedCents),
      );
      toast.success('Copied splits and settlement only.');
    } catch {
      toast.error('Copy unavailable. Allow clipboard access and try again.');
    }
  }
  function choose(row: CardEntry, choice: Choice) {
    updateMutation.mutate({
      id: row.id,
      body: {
        isExcluded: choice === 'Omitted',
        myShare: choice === 'Split' ? halfShare(row.cents / 100) : null,
      },
    });
  }
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-muted-foreground">
                Monthly settlement
              </h2>
              <p
                aria-live="polite"
                className="mt-1 text-2xl font-bold tracking-tight text-primary"
              >
                {report.invalid
                  ? 'Check splits'
                  : net === 0
                    ? 'Even'
                    : label + ' ' + money(Math.abs(net))}
              </p>
            </div>
            <Button
              variant="outline"
              disabled={
                draft !== null ||
                busy ||
                !!report.invalid ||
                (!report.shared.length && !owedCents)
              }
              onClick={copy}
            >
              <Copy />
              Copy summary
            </Button>
          </div>
          <div className="space-y-2">
            <Line label="Her share of my purchases" amount={report.other} />
            {draft === null ? (
              <button
                className="flex w-full items-center justify-between gap-2 rounded-lg text-sm text-primary hover:underline"
                onClick={() =>
                  setDraft(owedCents ? (owedCents / 100).toFixed(2) : '')
                }
              >
                <span className="flex items-center gap-1.5 text-left">
                  My share of hers <Pencil size={13} />
                </span>
                <strong className="tabular-nums">{money(owedCents)}</strong>
              </button>
            ) : (
              <form
                className="space-y-2 rounded-xl bg-muted p-3 text-sm"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!busy) save.mutate(Math.round(Number(draft) * 100));
                }}
              >
                <label htmlFor="partner-share" className="font-medium">
                  My share of her purchases
                </label>
                <p className="text-xs text-muted-foreground">
                  Enter your part only. Leave out anything already counted in
                  Piggy.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="partner-share"
                    type="number"
                    inputMode="decimal"
                    required
                    min="0"
                    max="21474836.47"
                    step="0.01"
                    autoFocus
                    placeholder="0.00"
                    className="min-w-24 flex-1 bg-card"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <Button disabled={busy}>Save</Button>
                  <Button
                    variant="ghost"
                    type="button"
                    disabled={busy}
                    onClick={() => setDraft(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
          <button
            className="mt-auto flex items-center justify-between gap-2 border-t pt-3 text-left text-sm hover:text-primary"
            onClick={() => {
              setFilter('Omitted');
              setSearch('');
            }}
          >
            <span>
              From shared account{' '}
              <span className="text-muted-foreground">
                · {report.omitted.length} omitted
              </span>
            </span>
            <strong className="font-semibold tabular-nums">
              {money(report.fromShared)}
            </strong>
          </button>
        </Card>
        <Card className="space-y-4 p-5">
          <div>
            <h2 className="text-sm font-medium text-muted-foreground">
              Estimated savings after settlement
            </h2>
            {dashboard.isError ? (
              <button onClick={dashboard.retry} className="text-sm underline">
                Retry loading budget
              </button>
            ) : dashboard.isLoading ? (
              <p>Loading budget…</p>
            ) : !income ? (
              <Link className="text-primary underline" to="/">
                Set monthly income on the dashboard
              </Link>
            ) : report.invalid ? (
              <p>Check your splits first.</p>
            ) : (
              <p
                className={cn(
                  'mt-1 text-2xl font-bold tabular-nums tracking-tight',
                  remaining < 0 ? 'text-destructive' : 'text-[var(--positive)]',
                )}
              >
                {money(remaining)}
              </p>
            )}
          </div>
          {dashboard.data && !dashboard.isError && !dashboard.isLoading && (
            <div className="space-y-2">
              <Line label="Monthly income" amount={income} />
              <Line label="Fixed bills outside the card" amount={fixed} />
              <Line label="My card costs after splits" amount={cardCosts} />
              <Line label="My share of her purchases" amount={owedCents} />
            </div>
          )}
        </Card>
      </div>
      {report.invalid > 0 && (
        <p role="alert" className="text-destructive">
          A saved share exceeds the purchase amount. Choose Personal or split it
          again.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1 rounded-xl border bg-card p-1"
          aria-label="Filter activity"
          role="group"
        >
          {filters.map((v) => (
            <button
              key={v}
              className={cn(
                'rounded-lg px-2 py-2 text-sm font-medium sm:px-3',
                filter === v
                  ? 'bg-secondary text-secondary-foreground'
                  : 'text-muted-foreground hover:bg-muted',
              )}
              aria-pressed={v === filter}
              onClick={() => setFilter(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search purchases"
            placeholder="Search purchases"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 bg-card pl-9"
          />
        </div>
      </div>
      <Card className="divide-y px-4 sm:px-5">
        <div className="flex flex-wrap justify-between gap-2 py-3 text-sm text-muted-foreground">
          <span>
            <b>Split</b> divides a charge 50/50. <b>Omit</b> marks it as paid
            from the shared account.
          </span>
          <span>
            {visible.length} of {rows.length} · Monthly totals stay fixed when
            filtering
          </span>
        </div>
        {!rows.length ? (
          <p className="py-6 text-sm">
            No card activity this month.{' '}
            <Link className="font-semibold text-primary underline" to="/import">
              Import a CSV
            </Link>
          </p>
        ) : (
          !visible.length && (
            <p className="py-6 text-sm text-muted-foreground">
              No matching purchases.
            </p>
          )
        )}
        {visible.map((row) => {
          const selected: Choice = row.fromShared
            ? 'Omitted'
            : row.shared
              ? 'Split'
              : 'Personal';
          return (
            <div
              key={row.id}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3"
            >
              <div className="min-w-0 flex-1 basis-32">
                <p className="break-words text-sm font-semibold sm:text-base">
                  {row.description}
                </p>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {dayLabel(row.day)}
                  {row.category ? ' · ' + row.category : ''}
                  {row.invalid ? ' · Check split' : ''}
                  {row.unclassifiedCredit && !row.invalid
                    ? ' · Credit excluded from savings'
                    : ''}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p
                  className={cn(
                    'font-semibold',
                    row.total < 0 && 'text-[var(--positive)]',
                  )}
                >
                  {money(row.total)}
                </p>
                {row.shared && (
                  <p className="text-xs text-muted-foreground">
                    Mine {money(row.mine)}
                  </p>
                )}
              </div>
              <div
                role="group"
                aria-label={row.description}
                className="flex w-full gap-1 sm:w-64"
              >
                {row.payment ? (
                  <span className="ml-auto py-2 text-sm text-muted-foreground">
                    Card payment
                  </span>
                ) : (
                  (['Personal', 'Split', 'Omitted'] as const).map((choice) => {
                    const active = selected === choice && !row.invalid;
                    return (
                      <button
                        key={choice}
                        className={cn(
                          'flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg border text-sm font-medium',
                          active
                            ? choice === 'Personal'
                              ? 'bg-muted text-foreground'
                              : 'bg-secondary text-secondary-foreground border-primary/20'
                            : 'border-transparent text-muted-foreground hover:bg-muted',
                        )}
                        aria-pressed={active}
                        disabled={busy || !row.cents}
                        onClick={() => {
                          if (!active) choose(row, choice);
                        }}
                      >
                        {active && choice !== 'Personal' && <Check size={14} />}
                        {choice === 'Omitted' ? 'Omit' : choice}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </Card>
    </>
  );
}
