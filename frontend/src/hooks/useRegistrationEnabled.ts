import { useQuery } from '@tanstack/react-query';
import { getAuthConfig } from '@/api/auth';

/**
 * Whether the server accepts new sign-ups. `undefined` while loading (or if the request
 * fails), so pages keep their normal layout until the server says sign-up is closed.
 */
export function useRegistrationEnabled(): boolean | undefined {
  const { data } = useQuery({
    queryKey: ['auth-config'],
    queryFn: getAuthConfig,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return data?.registrationEnabled;
}
