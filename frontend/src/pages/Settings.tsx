import { AccountSecurity } from '@/components/settings/AccountSecurity';
import { useAuth } from '@/hooks/useAuth';
import type { User } from '@/contexts/auth-context';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MonthlyIncomeForm } from '@/components/settings/MonthlyIncomeForm';
import { Invites } from '@/components/settings/Invites';
import { ChangePasswordForm } from '@/components/settings/ChangePasswordForm';

export function Settings() {
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuth();

  async function handleSaveIncome(value: number | null) {
    const updated = await api<User>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ monthlyIncome: value }),
    });
    updateUser(updated);
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-1 break-words text-sm text-muted-foreground">
        Signed in as {user?.username}
      </p>
      <div className="mt-5 grid items-start gap-5 md:grid-cols-2">
        <div className="grid min-w-0 gap-5">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Default monthly income</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm mb-4">
                You can override this amount for individual months on the
                dashboard.
              </p>
              <MonthlyIncomeForm
                key={user?.id ?? 'loading'}
                initialValue={user?.monthlyIncome ?? null}
                onSave={handleSaveIncome}
              />
            </CardContent>
          </Card>
          {user?.canManageInvites && <Invites />}
        </div>
        <div className="grid min-w-0 gap-5">
          <AccountSecurity />
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Change password</CardTitle>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
