import type { SubscriptionItem } from '@/types';
import { formatCurrency } from '@/lib/transaction-utils';

/** Short note next to a subscription: new, a price change, or not charged yet this month. */
export function subscriptionNote(item: SubscriptionItem): string | null {
  if (item.isNew) return 'new';
  if (item.priceChanged) return `was ${formatCurrency(item.previousMonth)}`;
  if (item.thisMonth === 0) {
    const last = new Date(`${item.lastCharged}T00:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    return item.previousMonth > 0
      ? `not charged yet · last ${formatCurrency(item.previousMonth)} on ${last}`
      : `not charged yet · last on ${last}`;
  }
  return null;
}
