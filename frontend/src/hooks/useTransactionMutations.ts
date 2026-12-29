import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  updateTransaction,
  deleteTransaction,
  createTransaction,
  deleteTransactionsByDateRange,
} from '@/api/transactions';
import { toast } from 'sonner';
import { getMutationErrorMessage } from '@/lib/error-utils';

export function useTransactionMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof updateTransaction>[1];
    }) => updateTransaction(id, body),
    // Category, amount, split and omission edits can change membership or totals.
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(getMutationErrorMessage(err, 'Failed to update transaction'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(getMutationErrorMessage(err, 'Failed to delete transaction'));
    },
  });

  const deleteMonthMutation = useMutation({
    mutationFn: deleteTransactionsByDateRange,
    onSuccess: ({ deleted }) => {
      invalidate();
      toast.success(`Deleted ${deleted} transaction${deleted === 1 ? '' : 's'}.`);
    },
    onError: (err) => {
      invalidate();
      toast.error(getMutationErrorMessage(err, 'Failed to delete transactions'));
    },
  });

  const createMutation = useMutation({
    mutationFn: createTransaction,
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(getMutationErrorMessage(err, 'Failed to add transaction'));
    },
  });

  return {
    updateMutation,
    deleteMutation,
    deleteMonthMutation,
    createMutation,
  };
}
