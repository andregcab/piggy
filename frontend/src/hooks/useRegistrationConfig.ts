import { useQuery } from '@tanstack/react-query';
import { getAuthConfig } from '@/api/auth';

// Wait for an explicit answer before offering sign-up. A pending request
// and a failed request both leave sign-in available.
export function useRegistrationConfig() {
  return useQuery({
    queryKey: ['auth-config'],
    queryFn: getAuthConfig,
    staleTime: 30_000,
    retry: false,
  });
}
