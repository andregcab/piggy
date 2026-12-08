const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The month a from/to range covers, if it is exactly one calendar month. */
export function monthOfRange(
  from: string,
  to: string,
): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})-01$/.exec(from);
  if (!m) return null;
  const year = +m[1];
  const month = +m[2];
  return to === `${year}-${pad(month)}-${pad(lastDay(year, month))}`
    ? { year, month }
    : null;
}

export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function monthLabel(year: number, month: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}
