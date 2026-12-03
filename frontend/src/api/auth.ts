import { api } from '@/api/client';

export type AuthConfig = { registrationEnabled: boolean };

export async function getAuthConfig(): Promise<AuthConfig> {
  return api<AuthConfig>('/auth/config');
}
