import { describe, expect, it } from 'vitest';
import { subscriptionNote } from './subscriptions';

const item = (over: Partial<Parameters<typeof subscriptionNote>[0]>) => ({
  name: 'X',
  categoryName: null,
  thisMonth: 10,
  previousMonth: 10,
  lastCharged: '2026-11-03',
  isNew: false,
  priceChanged: false,
  ...over,
});

describe('subscriptionNote', () => {
  it('flags new subscriptions and price changes', () => {
    expect(subscriptionNote(item({ isNew: true, previousMonth: 0 }))).toBe('new');
    expect(subscriptionNote(item({ thisMonth: 12.99, previousMonth: 11.99, priceChanged: true }))).toBe(
      'was $11.99',
    );
  });

  it('notes charges that have not come in yet this month', () => {
    expect(
      subscriptionNote(item({ thisMonth: 0, previousMonth: 45, lastCharged: '2026-10-28' })),
    ).toBe('not charged yet · last $45.00 on Oct 28');
    // Last charge was before last month: only the date is known here.
    expect(
      subscriptionNote(item({ thisMonth: 0, previousMonth: 0, lastCharged: '2026-09-03' })),
    ).toBe('not charged yet · last on Sep 3');
  });

  it('says nothing for a steady charge', () => {
    expect(subscriptionNote(item({}))).toBeNull();
  });
});
