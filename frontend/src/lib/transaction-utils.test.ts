import { describe, it, expect } from 'vitest';
import {
  formatAmount,
  halfShare,
  formatCurrency,
  formatSignedCurrency,
  formatTransactionAmount,
  getMyShareDisplay,
  categoryUpdateBody,
  splitTotalHint,
} from './transaction-utils';

describe('formatAmount', () => {
  it('returns positive amounts in dollars', () => {
    expect(formatAmount('123.45')).toBe('$123.45');
  });

  it('formats negative amount with a minus sign', () => {
    expect(formatAmount('-50.00')).toBe('−$50.00');
  });
});

describe('formatCurrency', () => {
  it('formats positive number as $X.XX', () => {
    expect(formatCurrency(123.45)).toBe('$123.45');
  });

  it('formats zero', () => {
    expect(formatCurrency(1250)).toBe('$1,250.00');
    expect(formatCurrency(0)).toBe('$0.00');
  });
});

describe('formatSignedCurrency', () => {
  it('formats negative value as −$X.XX', () => {
    expect(formatSignedCurrency(-50.5)).toBe('−$50.50');
  });

  it('uses absolute value for display', () => {
    expect(formatSignedCurrency(-100)).toBe('−$100.00');
  });
});

describe('formatTransactionAmount', () => {
  it('returns full amount when no myShare', () => {
    expect(
      formatTransactionAmount({ amount: '100.00', myShare: null }),
    ).toBe('$100.00');
  });

  it('returns my share for negative amount when myShare set', () => {
    expect(
      formatTransactionAmount({ amount: '-80.00', myShare: '40.00' }),
    ).toBe('−$40.00');
  });

  it('returns my share for positive amount when myShare set', () => {
    expect(
      formatTransactionAmount({ amount: '80.00', myShare: '40.00' }),
    ).toBe('$40.00');
  });
});

describe('getMyShareDisplay', () => {
  it('returns null myShareVal and false isHalfSplit when no myShare', () => {
    const result = getMyShareDisplay({ amount: '100', myShare: null });
    expect(result.myShareVal).toBeNull();
    expect(result.isHalfSplit).toBe(false);
  });

  it('returns myShareVal when myShare set', () => {
    const result = getMyShareDisplay({ amount: '100', myShare: '50' });
    expect(result.myShareVal).toBe(50);
  });

  it('returns isHalfSplit true when myShare is half of amount', () => {
    const result = getMyShareDisplay({ amount: '100', myShare: '50' });
    expect(result.isHalfSplit).toBe(true);
  });

  it('returns isHalfSplit false when myShare is not half', () => {
    const result = getMyShareDisplay({ amount: '100', myShare: '40' });
    expect(result.isHalfSplit).toBe(false);
  });

  it('handles negative amount for half split', () => {
    const result = getMyShareDisplay({ amount: '-80', myShare: '40' });
    expect(result.myShareVal).toBe(40);
    expect(result.isHalfSplit).toBe(true);
  });
});

describe('categoryUpdateBody', () => {
  it('returns the change to send when the category differs', () => {
    expect(categoryUpdateBody('a', 'b')).toEqual({ categoryId: 'b' });
    expect(categoryUpdateBody(undefined, 'b')).toEqual({ categoryId: 'b' });
    expect(categoryUpdateBody('a', null)).toEqual({ categoryId: null });
  });

  it('returns null when nothing changed', () => {
    expect(categoryUpdateBody('a', 'a')).toBeNull();
    expect(categoryUpdateBody(undefined, null)).toBeNull();
  });
});

describe('splitTotalHint', () => {
  it('names the full amount when only my share is shown', () => {
    expect(splitTotalHint({ amount: '-120.00', myShare: '-60.00' })).toBe('of $120.00');
    expect(splitTotalHint({ amount: '-80.40', myShare: '-40.20' })).toBe('of $80.40');
  });

  it('is empty when the row is not split', () => {
    expect(splitTotalHint({ amount: '-6.30', myShare: null })).toBeNull();
  });
});

describe('halfShare', () => {
  it('assigns the odd cent to me on both a purchase and its refund', () => {
    expect(halfShare(-15.45)).toBe(7.73);
    expect(halfShare(15.45)).toBe(7.73);
    expect(halfShare(15.44)).toBe(7.72);
  });
});
