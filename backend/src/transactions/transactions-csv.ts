export const CSV_HEADER = [
  'Date',
  'Description',
  'Amount',
  'My share',
  'Category',
  'Account',
  'Omitted',
  'Notes',
];

export type CsvRow = {
  date: Date;
  description: string;
  amount: string;
  myShare: string | null;
  category: string | null;
  account: string;
  isExcluded: boolean;
  notes: string | null;
};

/**
 * Text cells starting with = + - @ (or a tab/CR) would run as formulas when the file is opened in a
 * spreadsheet; prefix them with an apostrophe. Only applied to text columns, never to amounts.
 */
function guardFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function cell(value: string): string {
  return /[",\r\n]|^\s|\s$/.test(value)
    ? `"${value.replace(/"/g, '""')}"`
    : value;
}

const money = (value: string | null) =>
  value === null ? '' : Number(value).toFixed(2);

export function toCsv(rows: CsvRow[]): string {
  const lines = [CSV_HEADER.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.date.toISOString().slice(0, 10),
        cell(guardFormula(r.description)),
        money(r.amount),
        money(r.myShare),
        cell(guardFormula(r.category ?? '')),
        cell(guardFormula(r.account)),
        r.isExcluded ? 'yes' : 'no',
        cell(guardFormula(r.notes ?? '')),
      ].join(','),
    );
  }
  return lines.join('\n') + '\n';
}
