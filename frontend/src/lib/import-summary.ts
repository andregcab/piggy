import type { ImportJob, ImportResult } from '@/types';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One-line outcome of an import, shown on the Import page after uploading. */
export function importHeadline(result: ImportResult): string {
  const { imported, skipped } = result;
  if (imported === 0 && skipped === 0) return 'The file had no transactions';
  if (imported === 0)
    return `Nothing new: all ${plural(skipped, 'transaction')} were already in piggy`;
  const head = `Imported ${plural(imported, 'new transaction')}`;
  return skipped > 0 ? `${head} · ${skipped} already in piggy` : head;
}

export type ImportJobRow = {
  id: string;
  filename: string;
  account: string;
  date: string;
  imported: number;
  skipped: number;
  possibleDuplicates: number;
  failed: boolean;
};

/** A row of the import history table. Older jobs have no duplicate count. */
export function importJobRow(job: ImportJob): ImportJobRow {
  return {
    id: job.id,
    filename: job.filename,
    account: job.account.name,
    date: job.createdAt.slice(0, 10),
    imported: job.summary?.imported ?? 0,
    skipped: job.summary?.skipped ?? 0,
    possibleDuplicates: job.summary?.possibleDuplicates ?? 0,
    failed: job.status === 'failed',
  };
}
