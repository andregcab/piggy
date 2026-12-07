import { toCsv, type CsvRow } from './transactions-csv';

const row = (over: Partial<CsvRow>): CsvRow => ({
  date: new Date('2026-11-05T00:00:00Z'),
  description: 'DINNER',
  amount: '-100',
  myShare: null,
  category: null,
  account: 'Card',
  isExcluded: false,
  notes: null,
  ...over,
});

describe('toCsv', () => {
  it('quotes cells with commas, quotes, newlines or edge spaces', () => {
    const csv = toCsv([
      row({ description: 'A, "B"', notes: 'line1\nline2', category: ' x' }),
    ]);
    expect(csv.split('\n')[1]).toBe(
      '2026-11-05,"A, ""B""",-100.00,," x",Card,no,"line1',
    );
  });

  it('neutralizes formulas in text but leaves negative amounts alone', () => {
    const line = toCsv([
      row({ description: '@SUM(A1)', notes: '+1', myShare: '-40' }),
    ]).split('\n')[1];
    expect(line).toBe("2026-11-05,'@SUM(A1),-100.00,-40.00,,Card,no,'+1");
  });
});
