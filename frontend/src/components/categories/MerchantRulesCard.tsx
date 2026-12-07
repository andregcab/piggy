import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteMerchantRule, getMerchantRules } from '@/api/merchantRules';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getMutationErrorMessage } from '@/lib/error-utils';

/** "Always file this merchant here" rules, created from the Remember prompt on Transactions. */
export function MerchantRulesCard() {
  const queryClient = useQueryClient();
  const { data: rules = [] } = useQuery({
    queryKey: ['merchant-rules'],
    queryFn: getMerchantRules,
  });
  const remove = useMutation({
    mutationFn: deleteMerchantRule,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['merchant-rules'] }),
    onError: (err) => toast.error(getMutationErrorMessage(err, 'Could not delete the rule')),
  });

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Merchant rules</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-3 text-sm text-muted-foreground">
          Imports file these merchants into their category before keywords are
          checked. Add one by changing a transaction&apos;s category and
          choosing Remember.
        </p>
        {rules.length === 0 ? (
          <p className="text-sm text-muted-foreground">No merchant rules yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {rules.map((rule) => (
              <li
                key={rule.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate">
                  <span className="font-medium">{rule.merchant}</span>
                  <span className="text-muted-foreground"> → {rule.category.name}</span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete rule for ${rule.merchant}`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(rule.id)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
