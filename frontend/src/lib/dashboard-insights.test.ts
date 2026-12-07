import { describe, expect, it } from 'vitest';
import { changeVsLastMonth, freshnessLine } from './dashboard-insights';

describe('changeVsLastMonth', () => {
  it('shows the difference with a direction', () => {
    expect(changeVsLastMonth(40, 25)).toBe('▲ $15.00 vs last month');
    expect(changeVsLastMonth(20, 25.5)).toBe('▼ $5.50 vs last month');
  });

  it('handles no change and no spending last month', () => {
    expect(changeVsLastMonth(25, 25)).toBe('same as last month');
    expect(changeVsLastMonth(12, 0)).toBe('none last month');
    expect(changeVsLastMonth(0, 0)).toBeNull();
  });
});

describe('freshnessLine', () => {
  it('says how recent the data is and how much needs a category', () => {
    expect(freshnessLine('2026-11-30', 2)).toBe('Data through Nov 30, 2026 · 2 uncategorized');
    expect(freshnessLine('2026-11-30', 1)).toBe('Data through Nov 30, 2026 · 1 uncategorized');
    expect(freshnessLine('2026-11-30', 0)).toBe('Data through Nov 30, 2026 · everything categorized');
  });

  it('is empty without data', () => {
    expect(freshnessLine(null, 0)).toBeNull();
  });
});
