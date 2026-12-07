import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { nameMatches } from '@/lib/delete-guard';
import type { Account } from '@/types';

type DeleteAccountDialogProps = {
  account: Account | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: string) => void;
  pending: boolean;
};

/** Deleting an account deletes all its transactions, so say how many and ask for the name. */
export function DeleteAccountDialog({
  account,
  onOpenChange,
  onConfirm,
  pending,
}: DeleteAccountDialogProps) {
  const [typed, setTyped] = useState('');
  const { data } = useQuery({
    queryKey: ['transactions', 'account-count', account?.id],
    queryFn: () => getTransactions({ accountId: account!.id, limit: 1 }),
    enabled: Boolean(account),
  });
  const count = data?.total;

  const close = (open: boolean) => {
    if (!open) setTyped('');
    onOpenChange(open);
  };

  return (
    <Dialog open={Boolean(account)} onOpenChange={close}>
      <DialogContent className="border-destructive/50 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-destructive">Delete account</DialogTitle>
        </DialogHeader>
        {account && (
          <div className="space-y-3">
            <p className="text-sm">
              Deleting <span className="font-medium">{account.name}</span> also
              deletes{' '}
              {count === undefined
                ? 'its transactions'
                : `its ${count} transaction${count === 1 ? '' : 's'}`}
              , with their categories, splits and notes.{' '}
              <span className="text-muted-foreground">This cannot be undone.</span>
            </p>
            <div className="grid gap-2">
              <Label htmlFor="delete-account-confirm">
                Type the account name to confirm
              </Label>
              <Input
                id="delete-account-confirm"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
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
            disabled={!account || !nameMatches(typed, account.name) || pending}
            onClick={() => account && onConfirm(account.id)}
          >
            Delete account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
