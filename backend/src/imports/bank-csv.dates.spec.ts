import { parseBankCsv } from './bank-csv.parser';

// Dates are stored as UTC midnight of the calendar day. Run these with a non-UTC timezone so
// parsing that depends on the server's timezone fails here, not only on a machine outside UTC.
describe('parseBankCsv dates', () => {
  const originalTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/New_York';
  });
  afterAll(() => {
    process.env.TZ = originalTz;
  });

  it('reads MM/DD/YYYY as that calendar day in UTC', () => {
    const rows = parseBankCsv(`Date,Description,Amount
11/30/2026,TRANSIT*CITY PAYGO,-3.00
1/5/2026,SHORT DATE,-1.00`);
    expect(rows.map((r) => r.date.toISOString())).toEqual([
      '2026-11-30T00:00:00.000Z',
      '2026-01-05T00:00:00.000Z',
    ]);
  });

  it('reads YYYY-MM-DD as that calendar day in UTC', () => {
    const rows = parseBankCsv(`Date,Description,Amount
2026-11-30,COFFEE,-3.00`);
    expect(rows[0].date.toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });

  it("uses Chase's Post Date whatever the column order", () => {
    const postFirst =
      parseBankCsv(`Post Date,Transaction Date,Description,Amount
11/10/2026,11/08/2026,SANDWICH,-9.00`);
    const transactionFirst =
      parseBankCsv(`Transaction Date,Post Date,Description,Amount
11/08/2026,11/10/2026,SANDWICH,-9.00`);
    expect(postFirst[0].date.toISOString()).toBe('2026-11-10T00:00:00.000Z');
    expect(transactionFirst[0].date.toISOString()).toBe(
      '2026-11-10T00:00:00.000Z',
    );
  });

  it('skips rows with an unreadable date', () => {
    const rows = parseBankCsv(`Date,Description,Amount
not-a-date,BAD,-1.00
11/30/2026,GOOD,-1.00`);
    expect(rows.map((r) => r.description)).toEqual(['GOOD']);
  });
});
