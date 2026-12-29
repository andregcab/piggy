import { displayMerchant } from '@/lib/merchant-name';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Ellipsis, Pencil, Trash2, Split, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatTransactionAmount, splitTotalHint } from '@/lib/transaction-utils';
import { useTransactionRow, type RowProps } from './useTransactionRow';

export function TransactionCard(props: RowProps) {
  const { transaction, categories, onDelete, editState } = props;
  const {
    editDate,
    editDescription,
    editAmount,
    editType,
    editCategoryId,
    editNotes,
    setEditDate,
    setEditDescription,
    setEditAmount,
    setEditType,
    setEditCategoryId,
    setEditNotes,
    handleEditCancel,
    handleEditStart,
  } = editState;
  const {
    isEditing,
    onEditSave,
    changeCategory,
    needsReview,
    myShareVal,
    isHalfSplit,
    handleHalfClick,
    toggleExclude,
  } = useTransactionRow(props);

  const [open, setOpen] = useState(false);
  if (isEditing) {
    return (
      <div className="py-4">
        <form
          id={`edit-tx-card-form-${transaction.id}`}
          onSubmit={onEditSave}
          className="space-y-3"
        >
          <div className="grid gap-2">
            <Label htmlFor={`tx-date-${transaction.id}`}>Date</Label>
            <DatePicker
              id={`tx-date-${transaction.id}`}
              value={editDate}
              onChange={setEditDate}
              triggerClassName="h-8"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`tx-desc-${transaction.id}`}>Description</Label>
            <Input
              id={`tx-desc-${transaction.id}`}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder="Description"
              className="h-8"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`tx-amount-${transaction.id}`}>Amount</Label>
            <div className="flex items-center gap-3">
              <Input
                id={`tx-amount-${transaction.id}`}
                type="number"
                step="0.01"
                min="0.01"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="h-8 w-[5.5rem]"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 min-w-0 px-2.5 text-xs rounded font-mono border-input bg-muted/30"
                onClick={() => setEditType(editType === 'debit' ? 'credit' : 'debit')}
                title={
                  editType === 'debit'
                    ? 'Expense — click to switch to Income'
                    : 'Income — click to switch to Expense'
                }
                aria-pressed={editType === 'debit'}
                aria-label={`Type: ${editType === 'debit' ? 'Expense' : 'Income'}. Click to toggle.`}
              >
                <span
                  className={
                    editType === 'debit'
                      ? 'text-primary font-semibold'
                      : 'text-muted-foreground'
                  }
                >
                  −
                </span>
                <span className="text-muted-foreground/60">/</span>
                <span
                  className={
                    editType === 'credit'
                      ? 'text-primary font-semibold'
                      : 'text-muted-foreground'
                  }
                >
                  +
                </span>
              </Button>
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Category</Label>
            <Combobox
              options={categories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              value={editCategoryId}
              onValueChange={(v) => setEditCategoryId(v)}
              placeholder="—"
              searchPlaceholder="Type to search..."
              allowEmpty
              emptyOption={{ value: null, label: '—' }}
              triggerClassName="w-full"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`tx-notes-${transaction.id}`}>Notes</Label>
            <Input
              id={`tx-notes-${transaction.id}`}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Notes"
              className="h-8"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm">
              Save
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleEditCancel}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    );
  }

  const date = new Date(transaction.date.slice(0, 10) + 'T00:00:00Z');
  const merchant = displayMerchant(transaction.description);
  return (
    <article className={cn('py-3', transaction.isExcluded && 'text-muted-foreground')}>
      <div className="flex justify-between gap-3 text-[15px] font-semibold">
        <span className="truncate" title={transaction.description}>
          {merchant}
        </span>
        <span
          className={cn(
            'shrink-0 tabular-nums',
            transaction.isExcluded && 'line-through',
          )}
        >
          {formatTransactionAmount(transaction)}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-3 text-[13px] text-muted-foreground">
        <time className="shrink-0" dateTime={transaction.date}>
          {date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year:
              date.getUTCFullYear() !== new Date().getFullYear()
                ? '2-digit'
                : undefined,
            timeZone: 'UTC',
          })}
        </time>
        <Combobox
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          value={transaction.category?.id ?? null}
          onValueChange={changeCategory}
          placeholder="Uncategorized"
          searchPlaceholder="Find category"
          allowEmpty
          emptyOption={{ value: null, label: 'No category' }}
          ariaLabel={`Category for ${transaction.description}`}
          className="min-w-52"
          triggerClassName={cn(
            'w-auto h-8 rounded-lg border-none bg-muted px-2 text-xs font-medium text-foreground shadow-none',
            needsReview &&
              'bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-100',
          )}
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto -mr-2 shrink-0"
              aria-label={`Actions for ${merchant}`}
            >
              <Ellipsis />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-52 p-1 [&>button]:w-full [&>button]:justify-start"
            onClick={() => setOpen(false)}
          >
            <Button variant="ghost" onClick={() => handleEditStart(transaction)}>
              <Pencil />
              Edit
            </Button>
            <Button variant="ghost" onClick={toggleExclude}>
              <EyeOff />
              {transaction.isExcluded ? 'Include in budget' : 'Omit from budget'}
            </Button>
            <Button variant="ghost" onClick={handleHalfClick}>
              <Split />
              {isHalfSplit ? 'Clear split' : 'Split 50/50'}
            </Button>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => onDelete(transaction)}
            >
              <Trash2 />
              Delete
            </Button>
          </PopoverContent>
        </Popover>
      </div>
      {(transaction.isExcluded || myShareVal != null || transaction.notes) && (
        <p className="mt-1 break-words text-xs text-muted-foreground">
          {[
            transaction.isExcluded && 'Omitted',
            myShareVal != null && 'Your share ' + splitTotalHint(transaction),
            transaction.notes,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </article>
  );
}
