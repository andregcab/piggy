#!/usr/bin/env bash
# Only the public recovery certificate belongs on the application host.
set -euo pipefail
umask 077
directory="${BACKUP_DIR:-$HOME/piggy-backups}"
certificate="${BACKUP_CERT:-$HOME/.config/piggy/backup.crt}"
label="${1:-manual}"
[[ "$label" =~ ^[a-zA-Z0-9_-]+$ ]] || exit 2
mkdir -p "$directory"
chmod 700 "$directory"
openssl x509 -in "$certificate" -noout -checkend 0 >/dev/null
file="$directory/piggy-$label-$(date +%Y%m%d-%H%M%S).dump.cms"
tmp="$(mktemp "$directory/.encrypted.XXXXXXXX")"
trap 'unlink "$tmp"' EXIT
docker exec piggy-db pg_dump -U piggy -Fc --exclude-table-data='public."Session"' \
  --exclude-table-data='public."PasskeyChallenge"' --exclude-table-data='public."BankSandbox"' piggy |
  openssl cms -encrypt -binary -aes-256-gcm -outform DER -recip "$certificate" \
    -keyopt rsa_padding_mode:oaep -keyopt rsa_oaep_md:sha256 -out "$tmp"
# Publish a complete archive without overwriting an earlier one.
ln "$tmp" "$file"
printf '%s\n' "$file"
