# Deployment Guide (Home Server)

This guide covers deploying the budget tracker on your home server.

## Architecture

- **Backend**: NestJS API on port 3000 (configurable)
- **Frontend**: Static files (Vite build) + reverse proxy
- **Database**: PostgreSQL

## Prerequisites

- Node.js 22.12+
- PostgreSQL
- Reverse proxy (nginx, Caddy, Traefik, etc.)

---

## 1. Database

Create a PostgreSQL database and user:

```sql
CREATE DATABASE budget_tracker;
CREATE USER budget_user WITH ENCRYPTED PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE budget_tracker TO budget_user;
```

---

## 2. Backend Environment

Copy and edit `backend/.env`:

```bash
cp backend/.env.example backend/.env
```

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | `postgresql://user:password@host:5432/budget_tracker` |
| `PORT` | No | Default 3000 |
| `CORS_ORIGIN` | Yes (prod) | Exact allowed HTTPS origins, separated by commas, e.g. `https://budget.home` |
| `NODE_ENV` | No | Set to `production` for prod |
| `REGISTRATION_ENABLED` | No | `false` closes sign-up (existing users still log in). Production defaults to closed |
| `REGISTRATION_MODE` | No | Set to `invite` to require a single-use code. Overrides `REGISTRATION_ENABLED`. |
| `INVITE_OWNER_ID` | For invites | Existing owner's immutable User ID. In invite mode a missing ID closes registration. |
| `AUTH_RATE_LIMIT` | No | `off` disables login/register rate limiting outside production only |

---

### Invite-only registration

Keep `REGISTRATION_ENABLED=false` so older images also block public registration.
Set `REGISTRATION_MODE=invite` and `INVITE_OWNER_ID` on the API, run the migrations,
and recreate the API container. Leave rate limiting enabled. To close registration
completely, remove `REGISTRATION_MODE` and leave `REGISTRATION_ENABLED=false`.

The owner can create and revoke invitations in **Settings → Invitations**. Copy the
code when it appears and share it privately. Only its hash is stored. A code expires
after 24 hours or one successful registration. The public request form only displays
a local acknowledgment. It does not store or transmit the address or notify anyone.

---

## 3. Frontend Environment (optional)

Only needed if the API is on a different origin than the frontend. If you use a reverse proxy that serves both from the same origin, skip this.

Create `frontend/.env.production`:

```
VITE_API_URL=https://api.yourserver.local/api
```

---

## 4. Build & Run

```bash
# Install dependencies
npm install
cd backend && npm install
cd ../frontend && npm install

# Generate Prisma client
npm run db:generate

# Run migrations (requires DATABASE_URL in backend/.env)
npm run db:migrate

# Seed default categories (optional)
cd backend && npm run db:seed

# Build
npm run build
```

**Run the backend:**

```bash
cd backend && NODE_ENV=production npm run start:prod
```

**Serve the frontend:** Use your reverse proxy to serve `frontend/dist` as static files.

---

## 5. Reverse Proxy (nginx example)

Serve frontend and proxy `/api` to the backend:

```nginx
server {
    listen 80;
    server_name budget.home;

    # Frontend
    root /path/to/budget-tracker/frontend/dist;
    index index.html;
    try_files $uri $uri/ /index.html;

    # API
    location /api {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

With this setup, the frontend uses `/api` (same origin), so no `VITE_API_URL` needed.

---

## 6. Caddy example

```caddy
budget.home {
    root * /path/to/budget-tracker/frontend/dist
    file_server
    try_files {path} /index.html

    handle /api/* {
        reverse_proxy 127.0.0.1:3000
    }
}
```

---

## 7. Process manager (optional)

Use systemd, PM2, or Docker to keep the backend running.

**systemd** (`/etc/systemd/system/budget-api.service`):

```ini
[Unit]
Description=Budget Tracker API
After=network.target postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/budget-tracker/backend
Environment=NODE_ENV=production
EnvironmentFile=/path/to/budget-tracker/backend/.env
ExecStart=/usr/bin/node dist/src/main.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

---

## 8. Session security and backup recovery

Serve the frontend and /api together over HTTPS. Production cookies are host-only,
Secure and HttpOnly with SameSite=Lax. Every write requires X-Piggy-Request set to 1.
The server checks Origin against CORS_ORIGIN and derives the passkey domain from that allowlist.
Existing bearer tokens are retired. Sessions expire after seven days and can be
revoked in Settings. A password change ends other sessions. Passkeys remain valid
until removed separately. Keep the password available for recovery and passkey management.

For the host-network Cloudflare tunnel, publish the web container only to
127.0.0.1:3010. Use a dedicated Docker network for web and API, plus an internal
network for API and PostgreSQL. Keep the database volume and credentials private.

Before the first deployment, create an OpenSSL 3 recovery key on a trusted **separate**
machine, once, in a new empty directory. Never overwrite an existing recovery key.

```sh
umask 077
mkdir -p ~/.config/piggy
mkdir ~/.config/piggy/recovery && cd ~/.config/piggy/recovery || exit 1
openssl req -x509 -newkey rsa:4096 -nodes -keyout backup.key -out backup.crt -days 3650 -subj '/CN=Piggy backup recovery'
```

Store a second secure offline copy of this directory. Install only backup.crt on
Servo at ~/.config/piggy/backup.crt. Run scripts/backup.sh for a manual snapshot.
The script encrypts PostgreSQL custom archives with OpenSSL CMS (AES-256-GCM and RSA-OAEP),
omits session and challenge rows, and fails if encryption fails. It uses the piggy-db container.
Backups are retained until explicitly removed. Review retention and test recovery regularly.

To verify a snapshot, run the following in the recovery directory. Choose an actual archive
filename. Never pipe unauthenticated output directly into a running database.

```sh
set -eo pipefail
umask 077
work=$(mktemp -d)
trap 'unlink "$work/archive.dump" && rmdir "$work"' EXIT
ssh servo 'cat ~/piggy-backups/ARCHIVE.dump.cms' | openssl cms -decrypt -binary -inform DER -recip backup.crt -inkey backup.key -out "$work/archive.dump"
pg_restore --file=/dev/null "$work/archive.dump"
```

For a restore, use pg_restore with --exit-on-error against a **new, isolated** database.
Validate the result, run migrations, clear restored sessions, challenges and outstanding
invites, and review passkeys before reopening access. An old snapshot can reinstate revoked
credentials. Take a fresh backup and get approval before switching the live database.

## 9. Updating a Docker deployment

`scripts/deploy.sh` updates a running Docker Compose deployment (services `piggy-db`,
`piggy-api`, `piggy-web`). Run it on the server from the piggy checkout:

```bash
./scripts/deploy.sh              # deploy origin/main
./scripts/deploy.sh <commit|ref> # deploy something else
```

It encrypts the database backup to `~/piggy-backups/`, tags the running images as `:rollback`, builds,
runs `prisma migrate deploy` from the new API image, restarts, and polls `/api/health` through
nginx. If the build, migration, restart or health check fails, it puts the previous images and
commit back. Migrations are not reversed, so keep them additive; restore the dump if the data
itself needs to go back. Override `COMPOSE_FILE`, `BACKUP_DIR` or `HEALTH_URL` if your layout
differs from servo's.

---

## Checklist

- [ ] PostgreSQL running, database created
- [ ] `backend/.env` with `DATABASE_URL`, `NODE_ENV=production`
- [ ] `CORS_ORIGIN` set to the exact public HTTPS origin without a trailing slash
- [ ] Migrations run (`npm run db:migrate`)
- [ ] Build completed (`npm run build`)
- [ ] Reverse proxy configured (frontend + `/api` → backend)
- [ ] Backend running (systemd, PM2, or manual)

## Bank sync preview

Signed-in users can visit /import/bank for a fictional Juniper Bank feed. No setup
or credentials are needed. The backend checks for due connections once a minute,
including after a restart. Each successful sync schedules the next check in 24 hours.
The sample bank adds one fictional row per day, retains up to 250 entries and
lets you simulate a pending purchase or an expired sign-in. Disconnect clears the
test connection and all of its preview rows.

Each user's connection, cursor and display rows live together in BankSandbox.
The service never writes to Account, Transaction or ImportJob. The encrypted
backup script excludes this disposable table's data. Disconnect before an
intentional restore because restoring a snapshot will lose test connection handles.

The optional owner-only [Plaid Sandbox](https://plaid.com/docs/sandbox/) adapter
is inactive by default. There is no production environment selector. Only the
Sandbox API is permitted and only Transactions is requested. When configured,
disconnect the fictional bank to see the Hosted Link option. For tests use First
Platypus Bank and Plaid's [test credentials](https://plaid.com/docs/sandbox/test-credentials/).
Never enter real credentials into the preview.

The optional adapter requires all three server-only environment variables
PLAID_SANDBOX_CLIENT_ID, PLAID_SANDBOX_SECRET and PIGGY_SANDBOX_TOKEN_KEY.
The last is an independent random 32-byte key encoded as 64 hexadecimal characters.
Keep these outside Git, browser bundles, logs and the database. Removing or replacing
the key before disconnecting will prevent remote removal of the sandbox item.
The first CORS_ORIGIN is the return origin for [Hosted Link](https://plaid.com/docs/link/hosted-link/).
Complete setup in the same Piggy session within 15 minutes. The server checks the
Link session with Plaid, exchanges the public token and encrypts the access token.
No Plaid script or credentials are needed on Piggy pages.

Run the bank-sandbox integration tests against a disposable test database.
Tests stub external API calls and exercise both successful and interrupted syncs.
A live Sandbox round trip requires separate validation before relying on the adapter.
