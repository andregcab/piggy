import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Moon, Sun, Menu, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/ui/button';
import { GettingStartedCard } from '@/components/GettingStartedCard';
import piggy from '@/assets/welcome.svg';
import { cn } from '@/lib/utils';

function ThemeToggle() {
  const { toggleTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className="h-9 w-9 shrink-0 relative"
      aria-label="Toggle light or dark theme"
    >
      <Moon className="h-4 w-4 block dark:hidden" aria-hidden />
      <Sun className="h-4 w-4 hidden dark:block" aria-hidden />
    </Button>
  );
}

// Primary: core workflow (most used). Secondary: setup/admin (less frequent).
const navPrimary = [
  { to: '/', label: 'Dashboard' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/categories', label: 'Categories' },
];
const navSecondary = [
  { to: '/import', label: 'Import' },
  { to: '/accounts', label: 'Accounts' },
  { to: '/settings', label: 'Settings' },
];

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const links = [...navPrimary, ...navSecondary].map(({ to, label }) => (
    <Link
      key={to}
      to={to}
      onClick={() => setMobileMenuOpen(false)}
      aria-current={location.pathname === to ? 'page' : undefined}
      className={cn(
        'rounded-xl px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted',
        location.pathname === to
          ? 'bg-accent text-accent-foreground font-semibold'
          : 'text-muted-foreground',
      )}
    >
      {label}
    </Link>
  ));
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-3"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-20 border-b bg-card">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-2 px-4 sm:px-6 lg:h-[72px] lg:gap-6">
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2 lg:hidden"
            aria-controls="mobile-links"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X /> : <Menu />}
          </Button>
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center gap-1 text-2xl font-extrabold tracking-[-0.05em]"
          >
            <img src={piggy} alt="" className="hidden w-14 sm:block" />
            Piggy
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {links}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-1 text-sm text-muted-foreground sm:gap-2">
            <span className="max-w-28 truncate">{user?.username}</span>
            <ThemeToggle />
            <Button variant="ghost" size="sm" className="-mr-2 px-2" onClick={logout}>
              Log out
            </Button>
          </div>
        </div>
        <nav
          hidden={!mobileMenuOpen}
          id="mobile-links"
          aria-label="Main"
          className="border-t p-3 lg:hidden"
        >
          <div className="grid grid-cols-2 gap-1">{links}</div>
        </nav>
      </header>
      <main
        id="main"
        className="mx-auto max-w-[1200px] px-4 pb-14 pt-5 sm:px-6 sm:pt-8"
      >
        {location.pathname !== '/import/bank' && location.pathname !== '/reconcile' && <GettingStartedCard />}
        <Outlet />
      </main>
    </div>
  );
}
