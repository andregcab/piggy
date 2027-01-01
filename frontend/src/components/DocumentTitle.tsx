import { useAuth } from '@/hooks/useAuth';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_TITLES: Record<string, string> = {
  '/login': 'Sign in – Piggy',
  '/request-invite': 'Request an invite – Piggy',
  '/register': 'Create account – Piggy',
  '/': 'Dashboard – Piggy',
  '/reconcile': 'Reconcile card – Piggy',
  '/accounts': 'Accounts – Piggy',
  '/transactions': 'Transactions – Piggy',
  '/import/bank': 'Bank sync sandbox – Piggy',
  '/import': 'Import – Piggy',
  '/categories': 'Categories – Piggy',
  '/settings': 'Settings – Piggy',
};

const DEFAULT_TITLE = 'Piggy';

export function DocumentTitle() {
  const { pathname } = useLocation();

  const { user } = useAuth();
  const title =
    pathname === '/' && !user
      ? 'Piggy – Personal budget tracker'
      : (ROUTE_TITLES[pathname] ?? DEFAULT_TITLE);

  useEffect(() => {
    document.title = title;
  }, [title]);

  return null;
}
