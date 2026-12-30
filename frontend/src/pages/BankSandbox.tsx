import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CircleCheck,
  Clock3,
  FlaskConical,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency } from '@/lib/transaction-utils';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

type Entry = {
  id: string;
  name: string;
  day: string;
  cents: number;
  pending: boolean;
  account: string;
};
type Bank = {
  source: 'sample' | 'plaid';
  institution: string;
  reconnect: boolean;
  failed: boolean;
  lastSync: string | null;
  nextSync: string | null;
  entries: Entry[];
};
type View = { canLink: boolean; pending: boolean; connection: Bank | null };
type Action =
  | 'sample'
  | 'link'
  | 'finish'
  | 'purchase'
  | 'sync'
  | 'reconnect'
  | 'expire'
  | 'disconnect';
const path = '/bank-sandbox';
const clock = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
const day = (value: string) =>
  new Date(value + 'T12:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

function Activity({ entries }: { entries: Entry[] }) {
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(12);
  const accounts = [...new Set(entries.map((t) => t.account))];
  const chosen = accounts.includes(filter) ? filter : '';
  const visible = chosen
    ? entries.filter((t) => t.account === chosen)
    : entries;
  if (!entries.length)
    return (
      <p className="rounded-xl border bg-card p-5 text-sm">
        No transactions yet. Piggy will check again automatically.
      </p>
    );
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
        <h2 className="font-semibold">
          Sample activity{' '}
          <span className="ml-1 text-muted-foreground tabular-nums">
            {visible.length}
          </span>
        </h2>
        {accounts.length > 1 && (
          <select
            aria-label="Filter by account"
            className="h-11 max-w-full rounded-xl border bg-card px-3 text-sm"
            value={chosen}
            onChange={(e) => {
              setFilter(e.target.value);
              setLimit(12);
            }}
          >
            <option value="">All accounts</option>
            {accounts.map((account) => (
              <option key={account}>{account}</option>
            ))}
          </select>
        )}
      </div>
      <ul className="divide-y px-4 sm:px-5">
        {visible.slice(0, limit).map((row) => (
          <li key={row.id} className="flex items-center gap-3 py-3.5">
            <div
              className={cn(
                'hidden size-9 shrink-0 place-items-center rounded-full sm:grid',
                row.cents > 0
                  ? 'bg-[var(--positive)]/10 text-[var(--positive)]'
                  : 'bg-muted text-muted-foreground',
              )}
              aria-hidden
            >
              {row.cents > 0 ? (
                <ArrowDownLeft size={17} />
              ) : (
                <ArrowUpRight size={17} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold sm:text-base">
                {row.name}
              </p>
              <p className="break-words text-xs text-muted-foreground sm:text-sm">
                {day(row.day)} · {row.account}
              </p>
            </div>
            <div className="text-right">
              <p
                className={cn(
                  'font-semibold tabular-nums',
                  row.cents > 0 && 'text-[var(--positive)]',
                )}
              >
                {formatCurrency(row.cents / 100)}
              </p>
              {row.pending && (
                <p className="text-xs text-muted-foreground">Pending</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {limit < visible.length && (
        <Button
          variant="ghost"
          className="h-11 w-full"
          onClick={() => setLimit((n) => n + 30)}
        >
          Show more
        </Button>
      )}
    </Card>
  );
}

export function BankSandbox() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const returning = params.get('return') === '1';
  const started = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  const client = useQueryClient();
  const key = ['bank-sandbox', user?.id];
  const view = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<View>(path, { signal }),
    refetchInterval: (q) =>
      q.state.data?.connection?.lastSync === null ? 15000 : 60000,
  });
  const bank = view.data?.connection;
  const pending = view.data?.pending;
  const {
    mutate: run,
    isPending: busy,
    error,
  } = useMutation({
    mutationFn: async (action: Action) => {
      await client.cancelQueries({ queryKey: key });
      return api<View | { url: string }>(path + '/' + action, {
        method: 'POST',
      });
    },
    onMutate: () => setMessage(''),
    onSuccess: (result, action) => {
      if ('url' in result) {
        window.location.assign(result.url);
        return;
      }
      client.setQueryData(key, result);
      const updated = result.connection;
      if (!updated) {
        setMessage(
          bank
            ? 'Disconnected. Sample activity was removed.'
            : 'Setup canceled.',
        );
        return;
      }
      if (updated.failed || updated.reconnect || !updated.lastSync) return;
      if (action === 'purchase')
        setMessage('Pending purchase added. Tap Sync now to see it post.');
      else if (action === 'sync') {
        const prior = new Map(bank?.entries.map((row) => [row.id, row]));
        const changed =
          updated.entries.some(
            (row) => JSON.stringify(row) !== JSON.stringify(prior.get(row.id)),
          ) || updated.entries.length !== prior.size;
        setMessage(
          changed
            ? 'Activity updated.'
            : 'You’re up to date. No changes since your last sync.',
        );
      } else if (bank) setMessage('Bank reconnected.');
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: key });
    },
  });
  useEffect(() => {
    if (!returning || started.current || !view.data) return;
    started.current = true;
    setParams({}, { replace: true });
    if (view.data.pending) run('finish');
  }, [returning, view.data, run, setParams]);

  const sample = bank?.source === 'sample';
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          to="/import"
          className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} /> Import
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">Bank sync</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            <FlaskConical size={14} /> Sandbox
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Only test data appears here. Your budget stays separate.
        </p>
      </div>
      {view.isLoading && <p role="status">Checking your connection…</p>}
      {view.isError && (
        <p role="alert">
          Couldn’t load your test bank.{' '}
          <button className="underline" onClick={() => void view.refetch()}>
            Retry
          </button>
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error.message}
        </p>
      )}
      {pending && (
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold">Finish Plaid Sandbox setup</h2>
          <p className="text-sm text-muted-foreground">
            After completing the test sign-in, check the connection below.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              className="h-11"
              disabled={busy}
              onClick={() => run('finish')}
            >
              Check connection
            </Button>
            {!bank && (
              <Button
                variant="outline"
                className="h-11"
                disabled={busy}
                onClick={() => run('disconnect')}
              >
                Cancel setup
              </Button>
            )}
            <Button
              variant="ghost"
              className="h-11"
              disabled={busy}
              onClick={() => run('link')}
            >
              Restart sign-in
            </Button>
          </div>
        </Card>
      )}
      {view.data && !bank && !pending && (
        <>
          <Card className="overflow-hidden">
            <div
              className="flex items-center justify-center gap-3 bg-secondary/50 py-8 text-primary"
              aria-hidden
            >
              <div className="rounded-2xl border bg-card p-4 shadow-sm">
                <Landmark size={34} strokeWidth={1.7} />
              </div>
              <div className="w-7 border-t-2 border-dashed border-primary/40" />
              <RefreshCw size={21} />
              <div className="w-7 border-t-2 border-dashed border-primary/40" />
              <div className="grid size-[68px] place-items-center rounded-2xl border bg-card text-lg font-extrabold tracking-tight text-foreground shadow-sm">
                Piggy
              </div>
            </div>
            <CardContent className="space-y-4 pt-5">
              <h2 className="text-xl font-semibold">Try a sample bank</h2>
              <p className="text-muted-foreground">
                Connect Juniper Bank to see a fictional checking account and
                credit card update automatically. No bank login needed.
              </p>
              <Button
                className="h-12 w-full text-base"
                disabled={busy}
                onClick={() => run('sample')}
              >
                <Landmark /> Connect sample bank
              </Button>
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                Disconnect anytime to clear the sample activity.
              </p>
            </CardContent>
          </Card>
          {view.data.canLink && (
            <Card className="space-y-3 p-5">
              <h2 className="font-semibold">Plaid Sandbox</h2>
              <p className="text-sm text-muted-foreground">
                On Plaid’s test page, choose First Platypus Bank and use{' '}
                <code>user_good</code> and <code>pass_good</code>. Never enter
                real bank details.
              </p>
              <Button
                variant="outline"
                className="h-11"
                disabled={busy}
                onClick={() => run('link')}
              >
                Open Plaid Sandbox
              </Button>
            </Card>
          )}
        </>
      )}
      {bank && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
              <Landmark aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-lg font-semibold">
                {bank.institution}
              </h2>
              <p className="text-sm text-muted-foreground">
                {sample ? 'Sample bank' : 'Plaid Sandbox'}
              </p>
            </div>
            {!bank.reconnect && !bank.failed && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--positive)]">
                <CircleCheck size={16} /> Connected
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite" className="space-y-1">
              {bank.reconnect ? (
                <>
                  <h3 className="font-semibold">Reconnect your bank</h3>
                  <p className="text-sm text-muted-foreground">
                    Updates are paused. Your existing activity is still here.
                  </p>
                </>
              ) : bank.failed ? (
                <>
                  <h3 className="font-semibold">Sync couldn’t finish</h3>
                  <p className="text-sm text-muted-foreground">
                    We kept the last update and will try again.
                  </p>
                </>
              ) : (
                <>
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Clock3 size={16} />
                    {bank.lastSync
                      ? 'Updated ' + clock(bank.lastSync)
                      : 'Waiting for the first update'}
                  </p>
                  {bank.nextSync && (
                    <p className="text-sm text-muted-foreground">
                      Next check {clock(bank.nextSync)}
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="grid gap-2 min-[480px]:flex min-[480px]:flex-wrap">
              {sample && !bank.reconnect && (
                <Button
                  disabled={busy}
                  variant="outline"
                  className="h-11"
                  onClick={() => run('purchase')}
                >
                  Add sample purchase
                </Button>
              )}
              <Button
                className="h-11 shrink-0"
                disabled={busy}
                onClick={() =>
                  run(bank.reconnect ? (sample ? 'reconnect' : 'link') : 'sync')
                }
              >
                <RefreshCw className={busy ? 'animate-spin' : ''} />
                {bank.reconnect ? 'Reconnect' : 'Sync now'}
              </Button>
            </div>
          </div>
        </Card>
      )}
      {(busy || message) && (
        <p
          role="status"
          className="rounded-xl bg-muted px-4 py-3 text-sm font-medium"
        >
          {busy ? 'Updating connection…' : message}
        </p>
      )}
      {bank && (
        <>
          <Activity
            key={bank.entries.find((row) => row.pending)?.id ?? 'posted'}
            entries={bank.entries}
          />
          <div className="flex flex-wrap items-center gap-2">
            {!bank.reconnect && (
              <Button
                variant="outline"
                disabled={busy}
                className="h-11"
                onClick={() => run('expire')}
              >
                Simulate sign-in expiry
              </Button>
            )}
            <Button
              variant="ghost"
              className="h-11 text-destructive sm:ml-auto"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              <Unplug /> Disconnect
            </Button>
          </div>
        </>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <DialogHeader>
            <DialogTitle>Disconnect {bank?.institution}?</DialogTitle>
            <DialogDescription>
              This stops updates and removes all activity for this test bank.
              Your budget and CSV imports stay unchanged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirm(false);
                run('disconnect');
              }}
            >
              Disconnect and clear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
