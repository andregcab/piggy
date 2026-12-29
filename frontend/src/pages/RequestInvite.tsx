import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthPageLayout } from '@/components/AuthPageLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function RequestInvite() {
  const [done, setDone] = useState(false);
  return (
    <AuthPageLayout
      title="Request an invite"
      footer={
        <p className="text-center text-sm text-muted-foreground">
          Have a code?{' '}
          <Link
            to="/register"
            className="font-semibold text-foreground underline underline-offset-4"
          >
            Sign up
          </Link>
        </p>
      }
    >
      {done ? (
        <p role="status" className="text-sm text-muted-foreground">
          Thanks for your interest in Piggy. Invitations are limited.
        </p>
      ) : (
        // Intentionally local only. Never transmit or persist this address.
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            e.currentTarget.reset();
            setDone(true);
          }}
        >
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium">
              Email address
            </label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="off"
              className="h-11 rounded-lg border-foreground/20 bg-transparent shadow-none focus-visible:ring-foreground"
            />
          </div>
          <Button
            type="submit"
            className="h-11 w-full rounded-lg border-transparent bg-foreground text-background hover:bg-foreground/85"
          >
            Request invite
          </Button>
        </form>
      )}
    </AuthPageLayout>
  );
}
