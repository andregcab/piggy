import { useState } from 'react';
import { useAccounts } from '@/hooks/useAccounts';
import { useCategories } from '@/hooks/useCategories';
import { useTransactions } from '@/hooks/useTransactions';
import { useTransactionMutations } from '@/hooks/useTransactionMutations';
import { useTransactionEditState } from '@/hooks/useTransactionEditState';
import type { TransactionRow } from '@/types';
import { formatAmount } from '@/lib/transaction-utils';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ArrowDown, ArrowUp, Download, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { downloadTransactionsCsv } from '@/api/transactions';
import { getMutationErrorMessage } from '@/lib/error-utils';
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
  const {
    accountId,
    setAccountId,
    categoryId,
    setCategoryId,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    setMonth,
    page,
    setPage,
    limit,
    setLimit,
    sortOrder,
    setSortOrder,
    isLoading,
    items,
    total,
    sum,
    totalPages,
    search,
    setSearch,
  } = useTransactions();

  const {
    updateMutation,
    deleteMutation,
    deleteMonthMutation,
    createMutation,
  } = useTransactionMutations();

  const [deleteTarget, setDeleteTarget] =
    useState<TransactionRow | null>(null);
  const [deleteMonthOpen, setDeleteMonthOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const editState = useTransactionEditState(updateMutation);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Transactions</h1>

      <TransactionFiltersCard
        search={search}
        onSearchChange={setSearch}
        accounts={accounts}
        categories={categories}
        accountId={accountId}
        onAccountChange={setAccountId}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        fromDate={fromDate}
        onFromDateChange={setFromDate}
        toDate={toDate}
        onToDateChange={setToDate}
        onMonthChange={setMonth}
      />

      <Card className="mt-4">
        <CardHeader className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <CardTitle>Transactions ({total})</CardTitle>
            <p className="text-sm text-muted-foreground">
              Total{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatAmount(sum)}
              </span>{' '}
              (your share, omitted rows left out)
            </p>
          </div>
          <div className="flex flex-row items-center gap-3 flex-nowrap min-w-0 overflow-x-auto">
            <Button
              variant="outline"
              size="sm"
              className="md:hidden shrink-0"
              onClick={() =>
                setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))
              }
              title={
                sortOrder === 'desc'
                  ? 'Newest first (click for oldest first)'
                  : 'Oldest first (click for newest first)'
              }
            >
              {sortOrder === 'desc' ? (
                <ArrowDown className="mr-1 h-4 w-4" />
              ) : (
                <ArrowUp className="mr-1 h-4 w-4" />
              )}
              Date
            </Button>
            <div className="ml-auto flex items-center gap-3 shrink-0">
              <Button
                variant="default"
                size="sm"
                onClick={() => setAddOpen(true)}
              >
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
              <Button
                variant="outline"
                size="sm"
                title="Download the filtered transactions as a CSV file"
                onClick={() =>
                  downloadTransactionsCsv({
                    search: search || undefined,
                    accountId: accountId || undefined,
                    categoryId: categoryId || undefined,
                    fromDate: fromDate || undefined,
                    toDate: toDate || undefined,
                  }).catch((err) =>
                    toast.error(getMutationErrorMessage(err, 'Export failed')),
                  )
                }
              >
                <Download className="mr-1 h-4 w-4" />
                Export CSV
              </Button>
              <Label
                htmlFor="limit"
                className="text-sm text-muted-foreground whitespace-nowrap"
              >
                Per page
              </Label>
              <Select
                value={String(limit)}
                onValueChange={(v) => {
                  const next = parseInt(v, 10) as 25 | 50 | 100 | 250;
                  setLimit(next);
                }}
              >
                <SelectTrigger id="limit" className="w-[100px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                  <SelectItem value="250">250</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeleteMonthOpen(true)}
                title="Delete every transaction in the dates shown"
              >
                Delete these dates…
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <LoadingSpinner message="Loading transactions..." />
          ) : items.length === 0 ? (
            <p className="text-muted-foreground">
              No transactions match your filters.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {items.map((tx) => (
                  <TransactionCard
                    key={tx.id}
                    transaction={tx}
                    categories={categories}
                    onDelete={setDeleteTarget}
                    updateMutation={updateMutation}
                    editId={editState.editId}
                    editDate={editState.editDate}
                    editDescription={editState.editDescription}
                    editAmount={editState.editAmount}
                    editType={editState.editType}
                    editCategoryId={editState.editCategoryId}
                    editNotes={editState.editNotes}
                    onEditDateChange={editState.setEditDate}
                    onEditDescriptionChange={
                      editState.setEditDescription
                    }
                    onEditAmountChange={editState.setEditAmount}
                    onEditTypeChange={editState.setEditType}
                    onEditCategoryIdChange={
                      editState.setEditCategoryId
                    }
                    onEditNotesChange={editState.setEditNotes}
                    onEditSave={(e) =>
                      editState.handleEditSave(e, tx.id)
                    }
                    onEditCancel={editState.handleEditCancel}
                    onEditStart={editState.handleEditStart}
                  />
                ))}
              </div>
              <div className="hidden md:block">
                <Table className="table-fixed">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[100px] w-[100px]">
                        <button
                          type="button"
                          onClick={() =>
                            setSortOrder((o) =>
                              o === 'desc' ? 'asc' : 'desc',
                            )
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
                      <TableHead className="min-w-0 w-[220px]">
                        Description
                      </TableHead>
                      <TableHead className="min-w-[8.5rem] w-[8.5rem] shrink-0 text-right">
                        Amount
                      </TableHead>
                      <TableHead className="w-[150px] min-w-[120px]">
                        Actions
                      </TableHead>
                      <TableHead className="w-[160px]">
                        Category
                      </TableHead>
                      <TableHead className="w-[120px] min-w-[100px]">
                        Notes
                      </TableHead>
                      <TableHead className="w-20 shrink-0" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((tx) => (
                      <TransactionTableRow
                        key={tx.id}
                        transaction={tx}
                        categories={categories}
                        onDelete={setDeleteTarget}
                        updateMutation={updateMutation}
                        editId={editState.editId}
                        editDate={editState.editDate}
                        editDescription={editState.editDescription}
                        editAmount={editState.editAmount}
                        editType={editState.editType}
                        editCategoryId={editState.editCategoryId}
                        editNotes={editState.editNotes}
                        onEditDateChange={editState.setEditDate}
                        onEditDescriptionChange={
                          editState.setEditDescription
                        }
                        onEditAmountChange={editState.setEditAmount}
                        onEditTypeChange={editState.setEditType}
                        onEditCategoryIdChange={
                          editState.setEditCategoryId
                        }
                        onEditNotesChange={editState.setEditNotes}
                        onEditSave={(e) =>
                          editState.handleEditSave(e, tx.id)
                        }
                        onEditCancel={editState.handleEditCancel}
                        onEditStart={editState.handleEditStart}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
              {totalPages > 1 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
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
        </CardContent>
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
        defaultAccountId={accountId || (accounts[0]?.id ?? '')}
        defaultCategoryId={categoryId || null}
        createMutation={createMutation}
      />

      <DeleteMonthDialog
        open={deleteMonthOpen}
        onOpenChange={setDeleteMonthOpen}
        deleteMonthMutation={deleteMonthMutation}
        fromDate={fromDate}
        toDate={toDate}
        accountId={accountId}
        accountName={accounts.find((a) => a.id === accountId)?.name ?? null}
      />
    </div>
  );
}
