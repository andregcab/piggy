import { useState } from 'react';
import { useAccounts } from '@/hooks/useAccounts';
import { useAccountMutations } from '@/hooks/useAccountMutations';
import type { Account } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CreditCard, Landmark, Plus, Wallet } from 'lucide-react';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { AccountFormDialog } from '@/components/accounts/AccountFormDialog';
import { DeleteAccountDialog } from '@/components/accounts/DeleteAccountDialog';

const ACCOUNT_TYPES = [
  { value: 'checking', label: 'Checking' },
  { value: 'savings', label: 'Savings' },
  { value: 'credit_card', label: 'Credit card' },
] as const;

function getTypeLabel(type: string): string {
  return ACCOUNT_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function Accounts() {
  const { data: accounts = [], isLoading } = useAccounts();
  const { createMutation, updateMutation, deleteMutation } = useAccountMutations();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) setEditing(null);
  };

  if (isLoading) {
    return <LoadingSpinner message="Loading accounts..." />;
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Accounts</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus />
          Add account
        </Button>
      </div>
      <AccountFormDialog
        open={open}
        onOpenChange={handleOpenChange}
        editing={editing}
        createMutation={createMutation}
        updateMutation={updateMutation}
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.length === 0 && (
          <p className="text-muted-foreground">
            Add an account to start tracking transactions.
          </p>
        )}
        {accounts.map((acc) => {
          const Icon =
            acc.type === 'credit_card'
              ? CreditCard
              : acc.type === 'savings'
                ? Wallet
                : Landmark;
          return (
            <Card key={acc.id} className="flex min-w-0 flex-col gap-4 p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-xl bg-accent p-3 text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                {acc.isDefault && (
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
                    Default
                  </span>
                )}
              </div>
              <div>
                <h2 className="break-words text-lg font-semibold">{acc.name}</h2>
                <p className="break-words text-sm text-muted-foreground">
                  {[getTypeLabel(acc.type ?? 'checking'), acc.institution]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="mt-auto flex justify-between gap-3 border-t pt-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditing(acc);
                    setOpen(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleting(acc)}
                  disabled={deleteMutation.isPending}
                >
                  Delete
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
      <DeleteAccountDialog
        account={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={(id) =>
          deleteMutation.mutate(id, { onSuccess: () => setDeleting(null) })
        }
        pending={deleteMutation.isPending}
      />
    </div>
  );
}
