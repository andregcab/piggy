import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useCallback, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { apiUpload } from '@/api/client';
import { getImportJobs } from '@/api/imports';
import { useAccounts } from '@/hooks/useAccounts';
import type { ImportResult } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Combobox } from '@/components/ui/combobox';
import { cn } from '@/lib/utils';
import { getMutationErrorMessage } from '@/lib/error-utils';
import { importHeadline, importJobRow } from '@/lib/import-summary';
import { formatAmount, formatDateToMMDDYY } from '@/lib/transaction-utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function Import() {
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [lastResult, setLastResult] = useState<ImportResult | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  const { data: accounts = [] } = useAccounts();
  const { data: jobs = [] } = useQuery({
    queryKey: ['imports'],
    queryFn: getImportJobs,
  });

  const defaultAccount = accounts.find((a) => a.isDefault);
  const effectiveAccountId = accountId || defaultAccount?.id || '';

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file || !effectiveAccountId)
        throw new Error('Select an account and a file.');
      const formData = new FormData();
      formData.append('file', file);
      formData.append('accountId', effectiveAccountId);
      return apiUpload<ImportResult>('/imports', formData);
    },
    onSuccess: (data) => {
      setFile(null);
      setLastResult(data);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['imports'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success(importHeadline(data));
    },
    onError: (err) => {
      toast.error(getMutationErrorMessage(err, 'Import failed'));
    },
  });

  useEffect(() => {
    if (uploadMutation.error) errorRef.current?.focus();
  }, [uploadMutation.error]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f?.name.toLowerCase().endsWith('.csv')) setFile(f);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    // Only clear when actually leaving the drop zone (not when moving between div/label)
    const target = e.currentTarget as HTMLElement;
    const related = e.relatedTarget as Node | null;
    if (!related || !target.contains(related)) {
      setDragOver(false);
    }
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Import CSV</h1>
      <p className="text-muted-foreground mt-1">
        Upload your bank&apos;s CSV export (Date, Description and Amount
        columns). Overlapping exports are fine: transactions this account
        already has are skipped, so you can import the whole month again.
      </p>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Upload</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="import-account">Account</Label>
            <Combobox
              id="import-account"
              options={accounts.map((a) => ({
                value: a.id,
                label: a.name,
              }))}
              value={effectiveAccountId || null}
              onValueChange={(v) => setAccountId(v ?? '')}
              placeholder="Select account"
              searchPlaceholder="Type to search..."
              triggerClassName="w-full sm:w-[280px]"
            />
          </div>
          <div className="grid gap-2">
            <Label>CSV file</Label>
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={cn(
                'border-2 border-dashed rounded-lg p-8 text-center transition-colors',
                dragOver
                  ? 'border-primary bg-primary/5'
                  : 'border-muted-foreground/25',
                file ? 'bg-muted/50' : '',
              )}
            >
              <input
                type="file"
                accept=".csv"
                className="hidden"
                id="csv-file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <label
                htmlFor="csv-file"
                className="cursor-pointer block"
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDrop(e);
                }}
                onDragOver={handleDragOver}
              >
                {file ? (
                  <p className="font-medium">{file.name}</p>
                ) : (
                  <p className="text-muted-foreground">
                    Drag and drop a CSV here, or click to choose.
                  </p>
                )}
              </label>
            </div>
          </div>
          <div className="space-y-2">
            <Button
              disabled={
                !effectiveAccountId ||
                !file ||
                uploadMutation.isPending
              }
              onClick={() => uploadMutation.mutate()}
            >
              {uploadMutation.isPending ? 'Importing...' : 'Import'}
            </Button>
            {!uploadMutation.isPending &&
              (!effectiveAccountId || !file) && (
                <p className="text-sm text-muted-foreground">
                  {!effectiveAccountId && !file
                    ? 'Select an account and choose a CSV file to import.'
                    : !effectiveAccountId
                      ? 'Select an account to import into.'
                      : 'Choose a CSV file to import.'}
                </p>
              )}
          </div>
          {uploadMutation.error && (
            <p
              id="import-error"
              ref={errorRef}
              role="alert"
              className="text-destructive text-sm"
              tabIndex={-1}
            >
              {uploadMutation.error instanceof Error
                ? uploadMutation.error.message
                : 'Import failed'}
            </p>
          )}
        </CardContent>
      </Card>

      {lastResult && (
        <Card className="mt-4" role="status">
          <CardHeader>
            <CardTitle>{importHeadline(lastResult)}</CardTitle>
          </CardHeader>
          {lastResult.possibleDuplicates.length > 0 && (
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">
                These new rows may be pending charges you already added by
                hand. If so, delete one of each pair in Transactions.
              </p>
              <ul className="space-y-1 text-sm">
                {lastResult.possibleDuplicates.map(({ imported, existing }) => (
                  <li key={imported.id} className="flex flex-wrap gap-x-2">
                    <span className="font-medium">
                      {formatDateToMMDDYY(imported.date)} {imported.description}
                    </span>
                    <span className="tabular-nums">
                      {formatAmount(imported.amount)}
                    </span>
                    <span className="text-muted-foreground">
                      ↔ you added {formatDateToMMDDYY(existing.date)}{' '}
                      {existing.description}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          )}
        </Card>
      )}

      {jobs.length > 0 && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Recent imports</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead className="text-right">New</TableHead>
                  <TableHead className="text-right">Already in piggy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.slice(0, 10).map(importJobRow).map((job) => (
                  <TableRow key={job.id}>
                    <TableCell>{formatDateToMMDDYY(job.date)}</TableCell>
                    <TableCell>{job.account}</TableCell>
                    <TableCell className="max-w-[16rem] truncate" title={job.filename}>
                      {job.filename}
                      {job.failed && (
                        <span className="ml-2 text-destructive">failed</span>
                      )}
                      {job.possibleDuplicates > 0 && (
                        <span className="ml-2 text-muted-foreground">
                          {job.possibleDuplicates} possible duplicate
                          {job.possibleDuplicates === 1 ? '' : 's'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {job.imported}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {job.skipped}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
