import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { RegistrationError } from '@/components/RegistrationError';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { AuthPageLayout } from '@/components/AuthPageLayout';
import { getAuthErrorMessage } from '@/lib/auth-errors';
import { cn } from '@/lib/utils';
import { validateUsername, validatePassword } from '@/lib/validation';
import { useRegistrationConfig } from '@/hooks/useRegistrationConfig';

export function Register() {
  const [inviteCode, setInviteCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    password?: string;
    passwordConfirm?: string;
  }>({});
  const [loading, setLoading] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const passwordConfirmRef = useRef<HTMLInputElement>(null);
  const { register } = useAuth();
  const registration = useRegistrationConfig();
  const navigate = useNavigate();

  useEffect(() => {
    if (error) {
      errorRef.current?.focus();
    } else if (fieldErrors.username) {
      usernameRef.current?.focus();
    } else if (fieldErrors.password) {
      passwordRef.current?.focus();
    } else if (fieldErrors.passwordConfirm) {
      passwordConfirmRef.current?.focus();
    }
  }, [error, fieldErrors.username, fieldErrors.password, fieldErrors.passwordConfirm]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const usernameErr = validateUsername(username);
    const passwordErr = validatePassword(password);
    const confirmErr = password !== passwordConfirm ? 'Passwords do not match' : null;

    if (usernameErr || passwordErr || confirmErr) {
      setFieldErrors({
        username: usernameErr ?? undefined,
        password: passwordErr ?? undefined,
        passwordConfirm: confirmErr ?? undefined,
      });
      return;
    }

    setLoading(true);
    try {
      await register(
        username,
        password,
        passwordConfirm,
        registration.data?.inviteRequired ? inviteCode.trim() : undefined,
      );
      navigate('/', { replace: true });
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const signInFooter = (
    <p className="text-center text-sm text-muted-foreground">
      Already have an account?{' '}
      <Link
        to="/login"
        className="font-semibold text-foreground underline underline-offset-4"
      >
        Sign in
      </Link>
    </p>
  );

  if (registration.data === undefined) {
    return (
      <AuthPageLayout title="Create account" footer={signInFooter}>
        {registration.isError ? (
          <RegistrationError retry={registration.refetch} />
        ) : (
          <LoadingSpinner message="Checking sign-up availability…" />
        )}
      </AuthPageLayout>
    );
  }

  if (!registration.data.registrationEnabled) {
    return (
      <AuthPageLayout title="Sign-up is closed" footer={signInFooter}>
        <p className="text-sm text-muted-foreground">
          Ask the server owner to open sign-up for you.
        </p>
      </AuthPageLayout>
    );
  }

  return (
    <AuthPageLayout title="Create account" footer={signInFooter}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            id="register-error"
            ref={errorRef}
            role="alert"
            className="rounded-md bg-destructive/10 p-2 text-sm text-destructive"
            tabIndex={-1}
          >
            {error}
          </p>
        )}
        {registration.data.inviteRequired && (
          <div>
            <label htmlFor="inviteCode" className="mb-2 block text-sm font-medium">
              Invite code
            </label>
            <Input
              id="inviteCode"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground"
              required
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={100}
              aria-describedby="invite-help"
            />
            <p id="invite-help" className="mt-1 text-xs text-muted-foreground">
              No code?{' '}
              <Link
                to="/request-invite"
                className="font-semibold text-foreground underline underline-offset-4"
              >
                Request an invite
              </Link>
            </p>
          </div>
        )}
        <div>
          <label
            htmlFor="username"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Username
          </label>
          <Input
            ref={usernameRef}
            id="username"
            type="text"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (fieldErrors.username)
                setFieldErrors((f) => ({
                  ...f,
                  username: undefined,
                }));
            }}
            className={cn(
              'h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground',
              fieldErrors.username && 'border-destructive',
            )}
            required
            autoComplete="username"
            aria-invalid={!!fieldErrors.username}
            aria-describedby={fieldErrors.username ? 'username-error' : undefined}
          />
          {fieldErrors.username && (
            <p id="username-error" className="mt-1 text-xs text-destructive">
              {fieldErrors.username}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor="password"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Password
          </label>
          <PasswordInput
            ref={passwordRef}
            id="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password)
                setFieldErrors((f) => ({
                  ...f,
                  password: undefined,
                }));
              if (fieldErrors.passwordConfirm && e.target.value !== passwordConfirm) {
                setFieldErrors((f) => ({
                  ...f,
                  passwordConfirm: 'Passwords do not match',
                }));
              } else if (
                fieldErrors.passwordConfirm &&
                e.target.value === passwordConfirm
              ) {
                setFieldErrors((f) => ({
                  ...f,
                  passwordConfirm: undefined,
                }));
              }
            }}
            className={cn(
              'h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground',
              fieldErrors.password && 'border-destructive',
            )}
            required
            autoComplete="new-password"
            aria-invalid={!!fieldErrors.password}
            aria-describedby={fieldErrors.password ? 'password-error' : undefined}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            At least 8 characters, with one uppercase, one lowercase, and one number
          </p>
          {fieldErrors.password && (
            <p id="password-error" className="mt-1 text-xs text-destructive">
              {fieldErrors.password}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor="passwordConfirm"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Confirm password
          </label>
          <PasswordInput
            ref={passwordConfirmRef}
            id="passwordConfirm"
            value={passwordConfirm}
            onChange={(e) => {
              setPasswordConfirm(e.target.value);
              if (fieldErrors.passwordConfirm)
                setFieldErrors((f) => ({
                  ...f,
                  passwordConfirm: undefined,
                }));
            }}
            className={cn(
              'h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground',
              fieldErrors.passwordConfirm && 'border-destructive',
            )}
            required
            autoComplete="new-password"
            aria-invalid={!!fieldErrors.passwordConfirm}
            aria-describedby={
              fieldErrors.passwordConfirm ? 'passwordConfirm-error' : undefined
            }
          />
          {fieldErrors.passwordConfirm && (
            <p id="passwordConfirm-error" className="mt-1 text-xs text-destructive">
              {fieldErrors.passwordConfirm}
            </p>
          )}
        </div>
        <Button
          type="submit"
          className="h-11 w-full rounded-lg border-transparent bg-foreground text-background hover:bg-foreground/85"
          disabled={loading}
        >
          {loading ? 'Creating account...' : 'Sign up'}
        </Button>
      </form>
    </AuthPageLayout>
  );
}
