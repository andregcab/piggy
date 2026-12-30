import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  startAuthentication,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { AuthContext, type User } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null | undefined>();
  const clear = useCallback(() => {
    client.clear();
    setUser(null);
  }, [client]);

  useEffect(() => {
    localStorage.removeItem('token');
    const controller = new AbortController();
    api<User>('/auth/me', { signal: controller.signal })
      .then((u) => {
        if (!controller.signal.aborted) setUser(u);
      })
      .catch(() => {
        if (!controller.signal.aborted) clear();
      });
    function onStorage(event: StorageEvent) {
      if (event.key === 'piggy-session-change') window.location.reload();
    }
    window.addEventListener('piggy:expired', clear);
    window.addEventListener('storage', onStorage);
    return () => {
      controller.abort();
      window.removeEventListener('piggy:expired', clear);
      window.removeEventListener('storage', onStorage);
    };
  }, [clear]);

  // Recheck when returning to the app, including after a remote sign-out.
  useEffect(() => {
    if (!user) return;
    function checkSession() {
      if (document.visibilityState === 'visible') {
        void api<User>('/auth/me').catch(() => {
          // The client clears the session on a 401. Offline is recoverable.
        });
      }
    }
    document.addEventListener('visibilitychange', checkSession);
    return () => document.removeEventListener('visibilitychange', checkSession);
  }, [user]);

  async function authenticate(path: string, body: object) {
    const res = await api<{ user: User }>(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    client.clear();
    setUser(res.user);
    localStorage.setItem('piggy-session-change', String(Date.now()));
  }

  async function loginWithPasskey() {
    const optionsJSON = await api<PublicKeyCredentialRequestOptionsJSON>(
      '/auth/passkeys/login/options',
      { method: 'POST' },
    );
    const response = await startAuthentication({ optionsJSON });
    await authenticate('/auth/passkeys/login/verify', { response });
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      clear();
      localStorage.setItem('piggy-session-change', String(Date.now()));
    } catch {
      toast.error('Could not sign out. Check your connection and try again.');
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        loading: user === undefined,
        login: (username, password) =>
          authenticate('/auth/login', { username, password }),
        register: (username, password, passwordConfirm, inviteCode) =>
          authenticate('/auth/register', {
            username,
            password,
            passwordConfirm,
            inviteCode,
          }),
        loginWithPasskey,
        logout,
        updateUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
