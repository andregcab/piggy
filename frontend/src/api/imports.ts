import { api } from '@/api/client';
import type { ImportJob } from '@/types';

/** The 50 most recent imports, newest first. */
export async function getImportJobs(): Promise<ImportJob[]> {
  return api<ImportJob[]>('/imports');
}
