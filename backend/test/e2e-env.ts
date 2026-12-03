// Runs before every e2e test file. The e2e suite talks to a real Postgres and truncates it,
// so it only ever uses E2E_DATABASE_URL (never a DATABASE_URL that may point at real data).
process.env.DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://localhost:5432/piggy_e2e';
process.env.JWT_SECRET ??= 'e2e-secret';
process.env.AUTH_RATE_LIMIT ??= 'off';
