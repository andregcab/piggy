import { createHash } from 'node:crypto';

export const REGISTRATION_CLOSED_MESSAGE =
  'Registration is closed. Ask the owner for an invite.';
export const INVALID_INVITE_MESSAGE =
  'This invite code is invalid or expired. Ask for a new code.';

export function registrationConfig() {
  // Keep the legacy flag disabled on invite-only deployments so rolling back
  // to an older image cannot accidentally enable public registration.
  const mode = process.env.REGISTRATION_MODE?.trim().toLowerCase();
  if (mode === 'invite' && process.env.INVITE_OWNER_ID?.trim()) {
    return { registrationEnabled: true, inviteRequired: true };
  }
  return {
    registrationEnabled:
      mode === undefined &&
      (process.env.NODE_ENV === 'production'
        ? process.env.REGISTRATION_ENABLED?.trim().toLowerCase() === 'true'
        : process.env.REGISTRATION_ENABLED?.trim().toLowerCase() !== 'false'),
  };
}

export function canManageInvites(id: string) {
  return (
    registrationConfig().inviteRequired === true &&
    id === process.env.INVITE_OWNER_ID?.trim()
  );
}

export function inviteHash(code: string) {
  return createHash('sha256').update(code.trim()).digest('hex');
}
