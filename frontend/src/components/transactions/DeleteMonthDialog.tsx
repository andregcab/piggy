import { useState } from 'react';
import type { useTransactionMutations } from '@/hooks/useTransactionMutations';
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
import type { TransactionScope } from '@/api/transactions';
import { confirmPhraseMatches, deleteRangeSummary } from '@/lib/delete-guard';

type DeleteMonthDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deleteMonthMutation: ReturnType<
    typeof useTransactionMutations
  >['deleteMonthMutation'];
  filters: TransactionScope;
  accountName: string | null;
  categoryName: string | undefined;
  count: number;
};

export function DeleteMonthDialog({
  open,
  onOpenChange,
  deleteMonthMutation,
  filters,
  accountName,
  categoryName,
  count,
}: DeleteMonthDialogProps) {
  const [phrase, setPhrase] = useState('');
  const { fromDate, toDate } = filters;
  const hasRange = Boolean(fromDate && toDate);

  const close = (next: boolean) => {
    if (!next) setPhrase('');
    onOpenChange(next);
  };

  const handleDelete = () => {
    deleteMonthMutation.mutate(
      { filters, expectedCount: count },
      { onSuccess: () => close(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="border-destructive/50 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-destructive">
            Delete matching transactions
          </DialogTitle>
        </DialogHeader>
        {!hasRange ? (
          <p className="text-sm text-muted-foreground">Pick a date range first.</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm">
              {deleteRangeSummary({ count, accountName, fromDate, toDate })}
            </p>
            {filters.categoryId && (
              <p className="text-sm">Category: {categoryName ?? 'Selected category'}</p>
            )}
            {filters.search && (
              <p className="break-words text-sm">Search: “{filters.search}”</p>
            )}
            <p className="text-sm text-muted-foreground">
              This includes all matching pages and cannot be undone.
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
