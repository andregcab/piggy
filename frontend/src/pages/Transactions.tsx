import { useState } from 'react';
import { useAccounts } from '@/hooks/useAccounts';
import { useCategories } from '@/hooks/useCategories';
import { useTransactions } from '@/hooks/useTransactions';
import { useTransactionMutations } from '@/hooks/useTransactionMutations';
import { useTransactionEditState } from '@/hooks/useTransactionEditState';
import type { TransactionRow } from '@/types';
import { formatAmount } from '@/lib/transaction-utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { TransactionActions } from '@/components/transactions/TransactionActions';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { TransactionFiltersCard } from '@/components/transactions/TransactionFiltersCard';
import { TransactionCard } from '@/components/transactions/TransactionCard';
import { TransactionTableRow } from '@/components/transactions/TransactionTableRow';
import { AddTransactionDialog } from '@/components/transactions/AddTransactionDialog';
import { DeleteTransactionDialog } from '@/components/transactions/DeleteTransactionDialog';
import { DeleteMonthDialog } from '@/components/transactions/DeleteMonthDialog';

export function Transactions() {
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const state = useTransactions();
  const {
    accountId,
    categoryId,
    filters,
    page,
    setPage,
    sortOrder,
    setSortOrder,
    isLoading,
    items,
    total,
    sum,
    totalPages,
  } = state;
  const filterCategories = [
    { id: 'uncategorized', name: 'Needs review' },
    ...categories,
  ];

  const { updateMutation, deleteMutation, deleteMonthMutation, createMutation } =
    useTransactionMutations();

  const [deleteTarget, setDeleteTarget] = useState<TransactionRow | null>(null);
  const [deleteMonthOpen, setDeleteMonthOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const editState = useTransactionEditState(updateMutation);

  const rowProps = { categories, onDelete: setDeleteTarget, updateMutation, editState };
  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <Button className="h-10" onClick={() => setAddOpen(true)}>
          <Plus />
          Add
        </Button>
      </div>
      <TransactionFiltersCard
        state={state}
        accounts={accounts}
        categories={filterCategories}
        actions={
          <TransactionActions state={state} onDelete={() => setDeleteMonthOpen(true)} />
        }
      />
      <div
        className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
        aria-live="polite"
      >
        <span>
          {total} {total === 1 ? 'transaction' : 'transactions'}
        </span>
        <span title="Excludes omitted rows">
          Your share{' '}
          <strong className="ml-1 text-[15px] tabular-nums text-foreground">
            {formatAmount(sum)}
          </strong>
        </span>
      </div>
      <Card className="overflow-hidden px-4">
        {state.isError ? (
          <p role="alert" className="py-6">
            Couldn’t load transactions.{' '}
            <button className="underline" onClick={() => state.refetch()}>
              Retry
            </button>
          </p>
        ) : isLoading ? (
          <LoadingSpinner className="py-6" message="Loading transactions..." />
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">
            {categoryId === 'uncategorized' && !accountId && !state.search
              ? 'Nothing left to categorize for these dates.'
              : 'No transactions match your filters.'}
          </p>
        ) : (
          <>
            <div className="divide-y lg:hidden">
              {items.map((tx) => (
                <TransactionCard key={tx.id} transaction={tx} {...rowProps} />
              ))}
            </div>
            <div className="hidden lg:block">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[100px] w-[100px]">
                      <button
                        type="button"
                        onClick={() =>
                          setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))
                        }
                        className="flex items-center gap-1 hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring rounded"
                        title={
                          sortOrder === 'desc'
                            ? 'Newest first (click for oldest first)'
                            : 'Oldest first (click for newest first)'
                        }
                      >
                        Date
                        {sortOrder === 'desc' ? (
                          <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUp className="h-4 w-4" />
                        )}
                      </button>
                    </TableHead>
                    <TableHead className="min-w-0 w-[220px]">Description</TableHead>
                    <TableHead className="min-w-[8.5rem] w-[8.5rem] shrink-0 text-right">
                      Amount
                    </TableHead>
                    <TableHead className="w-[150px] min-w-[120px]">Actions</TableHead>
                    <TableHead className="w-[160px]">Category</TableHead>
                    <TableHead className="w-[120px] min-w-[100px]">Notes</TableHead>
                    <TableHead className="w-20 shrink-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((tx) => (
                    <TransactionTableRow key={tx.id} transaction={tx} {...rowProps} />
                  ))}
                </TableBody>
              </Table>
            </div>
            {totalPages > 1 && (
              <div className="border-t py-4 flex flex-wrap justify-center items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <DeleteTransactionDialog
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        deleteMutation={deleteMutation}
      />

      <AddTransactionDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        accounts={accounts}
        categories={categories}
        defaultAccountId={
          accountId || accounts.find((a) => a.isDefault)?.id || accounts[0]?.id || ''
        }
        defaultCategoryId={categoryId === 'uncategorized' ? null : categoryId || null}
        createMutation={createMutation}
      />

      <DeleteMonthDialog
        open={deleteMonthOpen}
        onOpenChange={setDeleteMonthOpen}
        deleteMonthMutation={deleteMonthMutation}
        key={JSON.stringify([filters, total])}
        filters={filters}
        count={total}
        categoryName={filterCategories.find((c) => c.id === categoryId)?.name}
        accountName={accounts.find((a) => a.id === accountId)?.name ?? null}
      />
    </div>
  );
}
