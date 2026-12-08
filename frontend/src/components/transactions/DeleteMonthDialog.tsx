import { useState } from 'react';
import { useQuery, type UseMutationResult } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getTransactions } from '@/api/transactions';
import { confirmPhraseMatches, deleteRangeSummary } from '@/lib/delete-guard';

type DeleteMonthDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deleteMonthMutation: UseMutationResult<
    unknown,
    Error,
    { from: string; to: string; accountId?: string },
    unknown
  >;
  /** The date range and account shown on the page; category and search filters don't apply. */
  fromDate: string;
  toDate: string;
  accountId: string;
  accountName: string | null;
};

/** Deletes every transaction in the shown date range (and account), after typing "delete". */
export function DeleteMonthDialog({
  open,
  onOpenChange,
  deleteMonthMutation,
  fromDate,
  toDate,
  accountId,
  accountName,
}: DeleteMonthDialogProps) {
  const [phrase, setPhrase] = useState('');
  const hasRange = Boolean(fromDate && toDate);
  const { data } = useQuery({
    queryKey: ['transactions', 'delete-scope', fromDate, toDate, accountId],
    queryFn: () =>
      getTransactions({
        fromDate,
        toDate,
        accountId: accountId || undefined,
        limit: 1,
      }),
    enabled: open && hasRange,
  });
  const count = data?.total;

  const close = (next: boolean) => {
    if (!next) setPhrase('');
    onOpenChange(next);
  };

  const handleDelete = () => {
    deleteMonthMutation.mutate(
      { from: fromDate, to: toDate, accountId: accountId || undefined },
      { onSuccess: () => close(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="border-destructive/50 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-destructive">
            Delete these dates
          </DialogTitle>
        </DialogHeader>
        {!hasRange ? (
          <p className="text-sm text-muted-foreground">
            Pick a date range first.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm">
              {count === undefined
                ? 'Counting transactions…'
                : deleteRangeSummary({ count, accountName, fromDate, toDate })}{' '}
              <span className="text-muted-foreground">This cannot be undone.</span>
            </p>
            <div className="grid gap-2">
              <Label htmlFor="delete-confirm">Type delete to confirm</Label>
              <Input
                id="delete-confirm"
                autoComplete="off"
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
              />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={
              !hasRange ||
              !count ||
              !confirmPhraseMatches(phrase) ||
              deleteMonthMutation.isPending
            }
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
