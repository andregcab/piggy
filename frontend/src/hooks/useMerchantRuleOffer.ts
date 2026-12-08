import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { rememberMerchant } from '@/api/merchantRules';
import { getMutationErrorMessage } from '@/lib/error-utils';
import { rememberPrompt, rememberResult } from '@/lib/merchant-rules';

/**
 * After a category change, offer to remember the merchant: saves a merchant rule and files the
 * merchant's other uncategorized transactions the same way.
 */
export function useMerchantRuleOffer() {
  const queryClient = useQueryClient();
  return (
    transaction: { id: string; description: string },
    categoryId: string,
    categoryName: string,
  ) => {
    if (categoryName.toLowerCase() === 'uncategorized') return;
    toast(rememberPrompt(transaction.description, categoryName), {
      duration: 8000,
      action: {
        label: 'Remember',
        onClick: async () => {
          try {
            const { updated } = await rememberMerchant({
              transactionId: transaction.id,
              categoryId,
              applyToSimilar: true,
            });
            for (const key of ['transactions', 'analytics', 'merchant-rules']) {
              void queryClient.invalidateQueries({ queryKey: [key] });
            }
            toast.success(rememberResult(updated, categoryName));
          } catch (err) {
            toast.error(getMutationErrorMessage(err, 'Could not save the rule'));
          }
        },
      },
    });
  };
}
