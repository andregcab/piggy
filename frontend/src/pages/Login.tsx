import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useRegistrationConfig } from '@/hooks/useRegistrationConfig';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { RegistrationError } from '@/components/RegistrationError';
import { AuthPageLayout } from '@/components/AuthPageLayout';
import { getAuthErrorMessage } from '@/lib/auth-errors';

export function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const { login, loginWithPasskey } = useAuth();
  const registration = useRegistrationConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/';

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageLayout
      title="Sign in"
      footer={
        <div
          className="min-h-5 text-center text-sm text-muted-foreground"
          aria-live="polite"
        >
          {registration.data?.registrationEnabled === true ? (
            <p>
              {registration.data.inviteRequired
                ? 'Have an invite?'
                : "Don't have an account?"}{' '}
              <Link
                to="/register"
                className="font-semibold text-foreground underline underline-offset-4"
              >
                Sign up
              </Link>
            </p>
          ) : registration.data?.registrationEnabled === false ? (
            <p>Sign-up is closed on this server.</p>
          ) : registration.isError ? (
            <RegistrationError retry={registration.refetch} />
          ) : null}
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            id="login-error"
            ref={errorRef}
            role="alert"
            className="rounded-md bg-destructive/10 p-2 text-sm text-destructive"
            tabIndex={-1}
          >
            {error}
          </p>
        )}
        <div>
          <label
            htmlFor="username"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Username
          </label>
          <Input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground"
            required
            autoComplete="username"
          />
        </div>
        <div>
          <label
            htmlFor="password"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Password
          </label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground"
            required
            autoComplete="current-password"
          />
        </div>
        <Button
          type="submit"
          className="h-11 w-full rounded-lg border-transparent bg-foreground text-background hover:bg-foreground/85"
          disabled={loading}
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </Button>
        {typeof PublicKeyCredential !== 'undefined' && (
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full rounded-lg"
            disabled={loading}
            onClick={async () => {
              setError('');
              setLoading(true);
              try {
                await loginWithPasskey();
                navigate(from, { replace: true });
              } catch {
                setError(
                  'Passkey sign-in didn’t finish. Try again or use your password.',
                );
              } finally {
                setLoading(false);
              }
            }}
          >
            Sign in with a passkey
          </Button>
        )}
      </form>
    </AuthPageLayout>
  );
}
