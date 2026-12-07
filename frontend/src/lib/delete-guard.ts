const day = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Confirmation text for deleting every transaction in a date range, so the scope is explicit. */
export function deleteRangeSummary({
  count,
  accountName,
  fromDate,
  toDate,
}: {
  count: number;
  accountName: string | null;
  fromDate: string;
  toDate: string;
}): string {
  const what = `${count} transaction${count === 1 ? '' : 's'}`;
  const from = accountName ?? 'all accounts';
  return `Delete ${what} from ${from}, ${day(fromDate)} – ${day(toDate)}?`;
}

/** Typed confirmation for bulk deletes. */
export function confirmPhraseMatches(input: string): boolean {
  return input.trim().toLowerCase() === 'delete';
}

/** Typed confirmation for deleting something by name (exact match, surrounding spaces ignored). */
export function nameMatches(input: string, name: string): boolean {
  return input.trim() !== '' && input.trim() === name.trim();
}
