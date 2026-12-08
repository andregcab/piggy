import { fingerprintRows, parseBankCsv } from './bank-csv.parser';

describe('parseBankCsv', () => {
  it('parses CSV with Date, Description, Amount', () => {
    const csv = `Date,Description,Amount
2024-01-15,COFFEE SHOP,-5.99
2024-01-16,PAYCHECK,2500.00`;
    const rows = parseBankCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].description).toBe('COFFEE SHOP');
    expect(rows[0].amount).toBe('-5.99');
    expect(rows[1].amount).toBe('2500.00');
  });

  it('throws when required columns missing', () => {
    const csv = `Col1,Col2
a,b`;
    expect(() => parseBankCsv(csv)).toThrow('CSV must have columns');
  });

  it('handles optional Type and Category', () => {
    const csv = `Date,Description,Amount,Type,Category
2024-01-01,Grocery,50.00,Debit,Groceries`;
    const rows = parseBankCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe('Debit');
    expect(rows[0].category).toBe('Groceries');
  });

  it('recognizes Transaction Date and vendor-specific category column', () => {
    const csv = `Transaction Date,Post Date,Description,Amount,Chase Category
2024-01-15,2024-01-16,AMAZON MKTPL*077QS1DE3,-42.99,Shopping`;
    const rows = parseBankCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].description).toBe('AMAZON MKTPL*077QS1DE3');
    expect(rows[0].category).toBe('Shopping');
  });

  it('strips dollar signs and commas from amount', () => {
    const csv = `Date,Description,Amount
2024-01-01,Test,"$1,234.56"`;
    const rows = parseBankCsv(csv);
    expect(rows[0].amount).toBe('1234.56');
  });

  it('decodes HTML entities that bank exports put in descriptions', () => {
    const csv = `Date,Description,Amount
2024-01-01,A&amp;B HARDWARE STORE,-10.00
2024-01-02,CORNER CAFE &AMP; GRILL,-5.00
2024-01-03,&quot;QUOTED&quot; &lt;SHOP&gt; O&#39;NEILL,-1.00`;
    const rows = parseBankCsv(csv);
    expect(rows.map((r) => r.description)).toEqual([
      'A&B HARDWARE STORE',
      'CORNER CAFE & GRILL',
      '"QUOTED" <SHOP> O\'NEILL',
    ]);
  });
});

describe('fingerprintRows', () => {
  const day = (rows: string) =>
    parseBankCsv(`Date,Description,Amount\n${rows}`);

  it('numbers identical rows of a day so each gets its own fingerprint', () => {
    const fps = fingerprintRows(
      'acct',
      day('11/09/2026,MTA,-3.00\n11/09/2026,MTA,-3.00\n11/09/2026,MTA,-3.00'),
    );
    expect(new Set(fps).size).toBe(3);
    expect(fps.every((f) => f.startsWith('fp1-'))).toBe(true);
  });

  it('gives the same fingerprints for the same rows in any order or file', () => {
    const a = fingerprintRows(
      'acct',
      day('11/09/2026,MTA,-3.00\n11/08/2026,COFFEE,-4.00'),
    );
    const b = fingerprintRows(
      'acct',
      day(
        '11/08/2026,COFFEE,-4.00\n11/30/2026,NEW,-1.00\n11/09/2026,MTA,-3.00\n11/09/2026,MTA,-3.00',
      ),
    );
    expect(b).toEqual(expect.arrayContaining(a));
  });

  it('differs by account, day, description and amount', () => {
    const base = fingerprintRows('acct', day('11/09/2026,MTA,-3.00'))[0];
    expect(fingerprintRows('other', day('11/09/2026,MTA,-3.00'))[0]).not.toBe(
      base,
    );
    expect(fingerprintRows('acct', day('11/10/2026,MTA,-3.00'))[0]).not.toBe(
      base,
    );
    expect(fingerprintRows('acct', day('11/09/2026,MTB,-3.00'))[0]).not.toBe(
      base,
    );
    expect(fingerprintRows('acct', day('11/09/2026,MTA,-3.25'))[0]).not.toBe(
      base,
    );
  });
});
