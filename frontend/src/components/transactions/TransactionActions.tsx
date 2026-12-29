import { useState } from 'react';
import { ArrowDownUp, Download, Ellipsis, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { downloadTransactionsCsv } from '@/api/transactions';
import type { useTransactions } from '@/hooks/useTransactions';
import { getMutationErrorMessage } from '@/lib/error-utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function TransactionActions({
  state,
  onDelete,
}: {
  state: ReturnType<typeof useTransactions>;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { sortOrder, setSortOrder, limit, setLimit, filters, searchPending, total } =
    state;
  const hasRange = filters.fromDate && filters.toDate;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Transaction actions"
          className="size-10"
        >
          <Ellipsis />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-1 p-2">
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={() => {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
            setOpen(false);
          }}
        >
          <ArrowDownUp />
          {sortOrder === 'asc' ? 'Show newest first' : 'Show oldest first'}
        </Button>
        <label className="flex items-center justify-between px-4 py-1 text-sm">
          Per page
          <select
            className="rounded-md border bg-card p-1"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value) as typeof limit)}
          >
            {[25, 50, 100, 250].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <Button
          variant="ghost"
          disabled={searchPending || !total}
          className="w-full justify-start"
          onClick={() => {
            setOpen(false);
            downloadTransactionsCsv(filters).catch((err) =>
              toast.error(getMutationErrorMessage(err, 'Export failed')),
            );
          }}
        >
          <Download />
          Export CSV
        </Button>
        <div className="border-t pt-1">
          <Button
            variant="ghost"
            disabled={!hasRange || !total || searchPending || state.isError}
            className="w-full justify-start text-destructive hover:text-destructive"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            <Trash2 />
            Delete matching rows…
          </Button>
          {!hasRange && (
            <p className="px-4 pb-2 text-xs text-muted-foreground">
              Select a date range to enable deletion.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
