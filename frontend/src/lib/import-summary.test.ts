import { describe, expect, it } from 'vitest';
import { importHeadline, importJobRow } from './import-summary';

describe('importHeadline', () => {
  const result = (imported: number, skipped: number) => ({
    jobId: 'j',
    imported,
    skipped,
    errors: 0,
    possibleDuplicates: [],
  });

  it('says how many rows were new and how many piggy already had', () => {
    expect(importHeadline(result(12, 30))).toBe(
      'Imported 12 new transactions · 30 already in piggy',
    );
    expect(importHeadline(result(1, 0))).toBe('Imported 1 new transaction');
  });

  it('says plainly when nothing was new', () => {
    expect(importHeadline(result(0, 40))).toBe(
      'Nothing new: all 40 transactions were already in piggy',
    );
    expect(importHeadline(result(0, 0))).toBe('The file had no transactions');
  });
});

describe('importJobRow', () => {
  it('reads counts from the job summary', () => {
    expect(
      importJobRow({
        id: '1',
        filename: 'Bank_Activity_20260105.csv',
        status: 'completed',
        createdAt: '2026-01-05T12:00:00.000Z',
        summary: { imported: 12, skipped: 30, total: 42, possibleDuplicates: 2 },
        account: { id: 'a', name: 'Main Card' },
      }),
    ).toEqual({
      id: '1',
      filename: 'Bank_Activity_20260105.csv',
      account: 'Main Card',
      date: '2026-01-05',
      imported: 12,
      skipped: 30,
      possibleDuplicates: 2,
      failed: false,
    });
  });

  it('copes with old jobs that have no duplicate count, and failed jobs', () => {
    const row = importJobRow({
      id: '2',
      filename: 'a.csv',
      status: 'failed',
      createdAt: '2026-02-01T09:00:00.000Z',
      summary: null,
      account: { id: 'a', name: 'Joint Checking' },
    });
    expect(row).toMatchObject({ imported: 0, skipped: 0, possibleDuplicates: 0, failed: true });
  });
});
