export const REGISTRATION_CLOSED_MESSAGE =
  'Registration is closed. Ask the owner for an invite.';

/** Sign-up is open unless REGISTRATION_ENABLED=false (read per request, so no restart is needed in tests). */
export function registrationEnabled(): boolean {
  return process.env.REGISTRATION_ENABLED?.trim().toLowerCase() !== 'false';
}
