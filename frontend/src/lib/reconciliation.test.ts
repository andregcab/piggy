import { describe, it, expect } from 'vitest';
import {
  reconcile,
  settlement,
  savingsEstimate,
  reconciliationText,
  type CardEntry,
} from './reconciliation';
const purchase: CardEntry = {
  id: '1',
  day: '2026-12-01',
  description: 'Market',
  cents: -4999,
  myCents: -2500,
  type: 'Sale',
  category: 'Food',
  omitted: false,
};
describe('card reconciliation', () => {
  it('assigns every cent once using saved splits, including a custom share and a refund', () => {
    const report = reconcile([
      purchase,
      { ...purchase, id: '2', cents: -5000, myCents: -1500 },
      { ...purchase, id: '3', cents: 1000, myCents: 500, type: 'Return' },
    ]);
    expect(report).toMatchObject({ total: 8999, mine: 3500, other: 5499 });
    expect(report.shared[0].other).toBe(2499);
  });
  it('keeps personal spending, omitted items and card payments out of the shared summary', () => {
    const report = reconcile([
      purchase,
      { ...purchase, description: 'Personal', myCents: null },
      { ...purchase, description: 'Private', omitted: true },
      {
        ...purchase,
        description: 'AUTOMATIC PAYMENT - THANK YOU',
        type: 'credit',
        cents: 5000,
      },
      { ...purchase, description: 'Statement', type: 'Payment', cents: 5000 },
    ]);
    expect(report.shared).toHaveLength(1);
    const text = reconciliationText('December', report, 0);
    expect(text).not.toMatch(/Personal|Private|THANK|Statement/);
    expect(text).toContain('Your share $24.99');
  });
  it('counts personal returns and flags unclassified credits left out of savings', () => {
    const credit = { ...purchase, cents: 1250, myCents: null, type: 'credit' };
    const report = reconcile([credit, { ...credit, type: 'Return' }]);
    expect(report.rows.map((r) => r.unclassifiedCredit)).toEqual([true, false]);
    expect(savingsEstimate(report, 0, [], 0).cardCosts).toBe(-1250);
  });
  it('flags an out-of-range share instead of calculating an impossible amount', () => {
    expect(reconcile([{ ...purchase, myCents: -5001 }])).toMatchObject({
      total: 0,
      invalid: 1,
    });
  });
});

describe('net monthly settlement', () => {
  it('nets the two directions and handles an even month', () => {
    expect(settlement(6000, 2500)).toEqual({ label: 'She owes me', net: 3500 });
    expect(settlement(1200, 2500)).toEqual({ label: 'I owe her', net: -1300 });
    expect(settlement(2500, 2500)).toEqual({ label: 'Even', net: 0 });
  });
  it('counts an omitted purchase only in the shared account subtotal', () => {
    const report = reconcile([
      purchase,
      { ...purchase, omitted: true, cents: -8000, myCents: null },
      {
        ...purchase,
        omitted: true,
        cents: 2000,
        myCents: null,
        type: 'Return',
      },
      { ...purchase, cents: 50000, type: 'Payment', omitted: true },
      { ...purchase, categoryId: 'fixed', cents: -1000, myCents: null },
    ]);
    expect(report.fromShared).toBe(6000);
    expect(report.other).toBe(2499);
    expect(
      savingsEstimate(
        report,
        100000,
        [
          { id: 'fixed', budget: 10 },
          { id: 'joint', budget: 500 },
        ],
        1000,
      ),
    ).toEqual({ cardCosts: 3500, fixed: 50000, remaining: 45500 });
    expect(reconciliationText('December', report, 2600)).toContain(
      'I owe you $1.01',
    );
  });
});
