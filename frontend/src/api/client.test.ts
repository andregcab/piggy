import { describe, expect, it } from 'vitest';
import { filenameFromDisposition } from './client';

describe('filenameFromDisposition', () => {
  it('reads the file name from a Content-Disposition header', () => {
    expect(
      filenameFromDisposition('attachment; filename="transactions-2026-11-01-2026-11-30.csv"'),
    ).toBe('transactions-2026-11-01-2026-11-30.csv');
  });

  it('falls back when the header is missing or has no name', () => {
    expect(filenameFromDisposition(null, 'download.csv')).toBe('download.csv');
    expect(filenameFromDisposition('attachment', 'download.csv')).toBe('download.csv');
  });
});
