import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
} from '@simplewebauthn/browser';
import { KeyRound, MonitorSmartphone } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';

type Key = { id: string; createdAt: string; lastUsedAt: string | null };
type Session = {
  id: string;
  device: string;
  current: boolean;
  createdAt: string;
};
const date = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export function AccountSecurity() {
  const client = useQueryClient();
  const keys = useQuery({
    queryKey: ['passkeys'],
    queryFn: () => api<Key[]>('/auth/passkeys'),
  });
  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: () => api<Session[]>('/auth/sessions'),
    refetchInterval: 60000,
  });
  const [action, setAction] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function choose(next: string | null) {
    setPassword('');
    setAction(next);
    setError('');
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = JSON.stringify({ password });
      if (action === 'add') {
        const optionsJSON = await api<PublicKeyCredentialCreationOptionsJSON>(
          '/auth/passkeys/enroll/options',
          { method: 'POST', body },
        );
        const response = await startRegistration({ optionsJSON });
        await api('/auth/passkeys/enroll/verify', {
          method: 'POST',
          body: JSON.stringify({ response }),
        });
        toast.success('Passkey added. You can use it next time you sign in.');
      } else {
        await api('/auth/passkeys/' + action, { method: 'DELETE', body });
        toast.success('Passkey removed from Piggy.');
      }
      choose(null);
      void client.invalidateQueries({ queryKey: ['passkeys'] });
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'Current password is incorrect'
          ? 'Check your current password and try again.'
          : 'Couldn’t update your passkeys. Try again.',
      );
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    try {
      await api('/auth/sessions/' + id, { method: 'DELETE' });
      void client.invalidateQueries({ queryKey: ['sessions'] });
      toast.success('Signed out that session.');
    } catch {
      toast.error('Could not end that session. Try again.');
    }
  }

  return (
    <>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound size={18} /> Passkeys
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Sign in with Face ID, Touch ID or your device PIN. You can still use
            your password.
          </p>
          {keys.isError && <p role="alert">Couldn’t load passkeys.</p>}
          {keys.data?.map((key, i) => (
            <div
              key={key.id}
              className="flex items-center justify-between gap-2 border-t pt-3"
            >
              <div>
                <p className="font-medium">Passkey {keys.data.length - i}</p>
                <p className="text-muted-foreground">
                  {key.lastUsedAt
                    ? 'Last used ' + date(key.lastUsedAt)
                    : 'Added ' + date(key.createdAt)}
                </p>
              </div>
              <Button
                variant="outline"
                disabled={!!action}
                onClick={() => choose(key.id)}
              >
                Remove
              </Button>
            </div>
          ))}
          {action ? (
            <form onSubmit={save} className="space-y-3 rounded-xl bg-muted p-3">
              <label className="block font-medium" htmlFor="key-confirm">
                {action === 'add'
                  ? 'Enter your password to add a passkey'
                  : 'Enter your password to remove this passkey'}
              </label>
              <PasswordInput
                id="key-confirm"
                required
                autoComplete="current-password"
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy}>
                  {action === 'add' ? 'Create passkey' : 'Remove passkey'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => choose(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : typeof PublicKeyCredential !== 'undefined' ? (
            <Button onClick={() => choose('add')}>Add passkey</Button>
          ) : (
            <p>Use a supported browser over HTTPS to add a passkey.</p>
          )}
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MonitorSmartphone size={18} /> Signed-in devices
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y text-sm">
          {sessions.isError && <p role="alert">Couldn’t load devices.</p>}
          {sessions.data?.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-medium">{s.device}</p>
                <p className="text-muted-foreground">{date(s.createdAt)}</p>
              </div>
              {s.current ? (
                <span className="text-xs font-semibold">This session</span>
              ) : (
                <Button variant="outline" onClick={() => revoke(s.id)}>
                  Sign out
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
