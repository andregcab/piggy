import type { Category, TransactionRow } from '@/types';
import type { useTransactionMutations } from '@/hooks/useTransactionMutations';
import type { useTransactionEditState } from '@/hooks/useTransactionEditState';
import { useMerchantRuleOffer } from '@/hooks/useMerchantRuleOffer';
import { halfShare, categoryUpdateBody, getMyShareDisplay } from '@/lib/transaction-utils';

export type RowProps = {
  transaction: TransactionRow;
  categories: Category[];
  onDelete: (transaction: TransactionRow) => void;
  updateMutation: ReturnType<typeof useTransactionMutations>['updateMutation'];
  editState: ReturnType<typeof useTransactionEditState>;
};

export function useTransactionRow({
  transaction,
  categories,
  updateMutation,
  editState,
}: RowProps) {
  const offerMerchantRule = useMerchantRuleOffer();
  const { id, category, amount, isExcluded } = transaction;
  const { myShareVal, isHalfSplit } = getMyShareDisplay(transaction);
  function changeCategory(value: string | null) {
    const body = categoryUpdateBody(category?.id, value);
    if (!body) return;
    updateMutation.mutate({ id, body });
    const chosen = categories.find((c) => c.id === value);
    if (chosen) offerMerchantRule(transaction, chosen.id, chosen.name);
  }
  return {
    isEditing: editState.editId === id,
    onEditSave: (e: React.FormEvent) => editState.handleEditSave(e, id),
    needsReview: !category || category.name.toLowerCase() === 'uncategorized',
    changeCategory,
    myShareVal,
    isHalfSplit,
    handleHalfClick: () =>
      updateMutation.mutate({
        id,
        body: { myShare: isHalfSplit ? null : halfShare(Number(amount)) },
      }),
    toggleExclude: () =>
      updateMutation.mutate({ id, body: { isExcluded: !isExcluded } }),
  };
}
