import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Login } from './Login';
import { Register } from './Register';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

function renderPage(
  page: React.ReactNode,
  registrationEnabled?: boolean,
  inviteRequired = false,
) {
  const client = new QueryClient();
  if (registrationEnabled !== undefined) {
    client.setQueryData(['auth-config'], { registrationEnabled, inviteRequired });
  }
  return renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={client}>{page}</QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('signed-out entry', () => {
  it('shows the welcome form at / without exposing the dashboard', () => {
    const html = renderPage(<ProtectedRoute>Private dashboard</ProtectedRoute>, true);
    expect(html).toContain('Sign in');
    expect(html).not.toContain('Private dashboard');
  });

  it('never flashes registration controls while waiting for the server', () => {
    const login = renderPage(<Login />);
    expect(login).toContain('id="password"');
    expect(login).not.toContain('href="/register"');
    expect(renderPage(<Register />)).not.toContain('<form');
  });

  it('offers one sign-up link and a working form when open', () => {
    expect(renderPage(<Login />, true).match(/href="\/register"/g)).toHaveLength(1);
    expect(renderPage(<Register />, true)).toContain('id="passwordConfirm"');
  });

  it('shows the invite prompt only on invite-only servers', () => {
    expect(renderPage(<Login />, true, true)).toContain('Have an invite?');
    expect(renderPage(<Register />, true, true)).toContain('id="inviteCode"');
    expect(renderPage(<Register />, true)).not.toContain('id="inviteCode"');
  });

  it('explains closed registration on both pages', () => {
    for (const page of [<Login key="login" />, <Register key="register" />]) {
      const html = renderPage(page, false);
      expect(html).toContain('Sign-up is closed');
      expect(html).not.toContain('href="/register"');
      expect(html).not.toContain('id="passwordConfirm"');
    }
  });
});
