import { describe, expect, it } from 'vitest';
import { monthLabel, monthOfRange, shiftMonth } from './month-range';

describe('monthOfRange', () => {
  it('recognizes a range covering exactly one calendar month', () => {
    expect(monthOfRange('2026-11-01', '2026-11-30')).toEqual({ year: 2026, month: 11 });
    expect(monthOfRange('2028-02-01', '2028-02-29')).toEqual({ year: 2028, month: 2 });
  });

  it('returns null for anything else', () => {
    expect(monthOfRange('2026-11-01', '2026-11-29')).toBeNull();
    expect(monthOfRange('2026-11-02', '2026-11-30')).toBeNull();
    expect(monthOfRange('2026-11-01', '2026-12-31')).toBeNull();
    expect(monthOfRange('', '')).toBeNull();
  });
});

describe('shiftMonth', () => {
  it('moves forward and back across years', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 3, -14)).toEqual({ year: 2025, month: 1 });
  });
});

describe('monthLabel', () => {
  it('names the month', () => {
    expect(monthLabel(2026, 11)).toBe('November 2026');
  });
});
