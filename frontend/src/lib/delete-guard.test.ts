import { describe, expect, it } from 'vitest';
import { confirmPhraseMatches, deleteRangeSummary, nameMatches } from './delete-guard';

describe('deleteRangeSummary', () => {
  it('names the count, account and dates', () => {
    expect(
      deleteRangeSummary({ count: 12, accountName: 'Main Card', fromDate: '2026-11-01', toDate: '2026-11-30' }),
    ).toBe('Delete 12 transactions from Main Card, Nov 1, 2026 – Nov 30, 2026?');
    expect(
      deleteRangeSummary({ count: 1, accountName: null, fromDate: '2026-11-01', toDate: '2026-11-30' }),
    ).toBe('Delete 1 transaction from all accounts, Nov 1, 2026 – Nov 30, 2026?');
  });
});

describe('confirmPhraseMatches', () => {
  it('accepts "delete" typed in any case, with spaces around', () => {
    expect(confirmPhraseMatches(' Delete ')).toBe(true);
    expect(confirmPhraseMatches('del')).toBe(false);
    expect(confirmPhraseMatches('')).toBe(false);
  });
});

describe('nameMatches', () => {
  it('requires the exact name (spaces around ignored)', () => {
    expect(nameMatches(' Main Card ', 'Main Card')).toBe(true);
    expect(nameMatches('sapphire', 'Main Card')).toBe(false);
    expect(nameMatches('', 'Main Card')).toBe(false);
  });
});
