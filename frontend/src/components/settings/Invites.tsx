import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Invite = { id: string; expiresAt: string };
type NewInvite = Invite & { code: string };

export function Invites() {
  const [issued, setIssued] = useState<NewInvite | null>(null);
  const [busy, setBusy] = useState(false);
  const invites = useQuery({
    queryKey: ['invites'],
    queryFn: () => api<Invite[]>('/invites'),
    refetchInterval: 30_000,
  });

  // Keep the code out of the query cache. Hide it after redemption or expiry.
  const current =
    issued && (busy || !invites.data || invites.data.some((i) => i.id === issued.id))
      ? issued
      : null;

  async function issue() {
    setBusy(true);
    try {
      setIssued(await api<NewInvite>('/invites', { method: 'POST' }));
      await invites.refetch();
    } catch {
      toast.error('Could not create an invite.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      await api('/invites/' + id, { method: 'DELETE' });
      if (issued?.id === id) setIssued(null);
      await invites.refetch();
      toast.success('Invite revoked.');
    } catch {
      toast.error('Could not revoke this invite.');
    } finally {
      setBusy(false);
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Code copied.');
    } catch {
      toast.error('Select the code to copy it manually.');
    }
  }

  return (
    <Card className="mt-4 max-w-md">
      <CardHeader>
        <CardTitle>Invitations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          Share a code privately with one person. It expires after 24 hours or the first
          successful sign-up.
        </p>
        {current ? (
          <div className="space-y-2 rounded-lg bg-muted p-3" role="status">
            <p>Copy this code now. It won’t be shown again.</p>
            <code className="block select-all break-all text-base">{current.code}</code>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => copy(current.code)}>
                <Copy />
                Copy code
              </Button>
              <Button size="sm" variant="outline" onClick={() => setIssued(null)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <Button onClick={issue} disabled={busy}>
            <Plus />
            Create invite
          </Button>
        )}
        {invites.isError && (
          <p role="alert">
            Couldn’t load active invites.{' '}
            <button className="underline" onClick={() => invites.refetch()}>
              Retry
            </button>
          </p>
        )}
        {invites.data?.map((invite) => (
          <div
            key={invite.id}
            className="flex items-center justify-between gap-2 border-t pt-3"
          >
            <div>
              <p className="font-medium">
                {current?.id === invite.id ? 'New invite' : 'Active invite'} ·{' '}
                {invite.id.slice(-5)}
              </p>
              <p className="text-xs text-muted-foreground">
                Expires{' '}
                {new Date(invite.expiresAt).toLocaleString(undefined, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => revoke(invite.id)}
            >
              Revoke
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
