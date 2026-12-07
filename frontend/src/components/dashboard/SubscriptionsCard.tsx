import { useQuery } from '@tanstack/react-query';
import { getSubscriptions } from '@/api/analytics';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { displayMerchant } from '@/lib/merchant-name';
import { subscriptionNote } from '@/lib/subscriptions';
import { formatCurrency } from '@/lib/transaction-utils';

/** Recurring charges for the month, with new ones, price changes and ones not charged yet. */
export function SubscriptionsCard({ year, month }: { year: number; month: number }) {
  const { data } = useQuery({
    queryKey: ['analytics', 'subscriptions', year, month],
    queryFn: () => getSubscriptions(year, month),
  });
  if (!data || data.items.length === 0) return null;

  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
        <CardTitle>Subscriptions</CardTitle>
        <span className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {formatCurrency(data.totalThisMonth)}
          </span>{' '}
          this month
        </span>
      </CardHeader>
      <CardContent>
        <ul className="space-y-1.5">
          {data.items.map((item) => {
            const note = subscriptionNote(item);
            return (
              <li
                key={item.name}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="min-w-0 truncate" title={item.name}>
                  {displayMerchant(item.name)}
                  {note && (
                    <span
                      className={
                        item.isNew || item.priceChanged
                          ? 'ml-2 rounded border border-border px-1.5 text-xs text-foreground'
                          : 'ml-2 text-xs text-muted-foreground'
                      }
                    >
                      {note}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  {item.thisMonth > 0 ? formatCurrency(item.thisMonth) : '—'}
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
