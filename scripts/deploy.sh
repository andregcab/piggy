#!/usr/bin/env bash
# Deploy piggy: back up the database, build, migrate, restart, health-check, roll back on failure.
#
# Run on the server from the piggy checkout:
#   ./scripts/deploy.sh [git-ref]        # default: origin/main
#
# First deploy of a checkout that predates this script:
#   git -C <checkout> fetch && git -C <checkout> show origin/main:scripts/deploy.sh > /tmp/deploy.sh
#   PIGGY_REPO=<checkout> bash /tmp/deploy.sh
#
# Environment overrides:
#   PIGGY_REPO    the piggy checkout (default: the checkout this script lives in)
#   COMPOSE_FILE  compose file that defines piggy-db, piggy-api, piggy-web
#                 (default: /home/andre/docker/docker-compose.yml)
#   BACKUP_DIR    where the pre-deploy database dump goes (default: ~/piggy-backups)
#   HEALTH_URL    checked through nginx after the restart (default: http://localhost:3010/api/health)
#
# The checkout is left on a detached HEAD at the deployed commit. Migrations run before the restart
# and are not reversed by a rollback (keep them additive); the pre-deploy dump is the way back for
# the data itself.
set -euo pipefail

REF="${1:-origin/main}"
REPO="${PIGGY_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
COMPOSE_FILE="${COMPOSE_FILE:-/home/andre/docker/docker-compose.yml}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/piggy-backups}"
HEALTH_URL="${HEALTH_URL:-http://localhost:3010/api/health}"
SERVICES=(piggy-api piggy-web)

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }
log() { printf '\n==> %s\n' "$*"; }
image_of() { docker inspect --format '{{.Config.Image}}' "$(compose ps -q "$1")"; }

rollback() {
  log "Rolling back to ${OLD_SHA:0:8}"
  git checkout --quiet --detach "$OLD_SHA"
  for s in "${SERVICES[@]}"; do
    docker image tag "${IMAGE[$s]%:*}:rollback" "${IMAGE[$s]}"
  done
  compose up -d --no-build --no-deps "${SERVICES[@]}"
  echo "    Rolled back the code and containers. Database migrations were not reversed."
  echo "    To restore the data itself: compose exec -T piggy-db pg_restore -U piggy -d piggy --clean --if-exists < $BACKUP"
  exit 1
}

# Everything runs inside main(), which bash parses completely before running it. Part-way through,
# the script checks out another commit, which may contain a different version of this file, and bash
# reads scripts incrementally; outside a function the rest of the run could come from the new file.
main() {
  cd "$REPO"
  if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
    echo "The checkout at $REPO has local changes; refusing to deploy." >&2
    exit 1
  fi

  git fetch --quiet origin
  NEW_SHA="$(git rev-parse --verify "${REF}^{commit}")"
  OLD_SHA="$(git rev-parse HEAD)"
  log "Deploying ${NEW_SHA:0:8} (running ${OLD_SHA:0:8})"

  log "Backing up the database"
  mkdir -p "$BACKUP_DIR"
  BACKUP="$BACKUP_DIR/piggy-predeploy-$(date +%Y%m%d-%H%M%S)-${OLD_SHA:0:8}.dump"
  compose exec -T piggy-db pg_dump -U piggy -Fc piggy > "$BACKUP"
  echo "    $BACKUP ($(du -h "$BACKUP" | cut -f1))"

  log "Tagging the running images for rollback"
  declare -gA IMAGE
  for s in "${SERVICES[@]}"; do
    IMAGE[$s]="$(image_of "$s")"
    docker image tag "${IMAGE[$s]}" "${IMAGE[$s]%:*}:rollback"
    echo "    ${IMAGE[$s]} -> ${IMAGE[$s]%:*}:rollback"
  done

  log "Checking out ${NEW_SHA:0:8}"
  git checkout --quiet --detach "$NEW_SHA"

  log "Building images"
  compose build "${SERVICES[@]}" || rollback

  log "Applying database migrations"
  compose run --rm --no-deps piggy-api npx prisma migrate deploy || rollback

  log "Restarting"
  compose up -d --no-build --no-deps "${SERVICES[@]}" || rollback

  log "Waiting for $HEALTH_URL"
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 3 "$HEALTH_URL" >/dev/null 2>&1; then
      log "Deployed ${NEW_SHA:0:8}: healthy"
      exit 0
    fi
    sleep 2
  done
  echo "    Not healthy after 60s. Last API logs:"
  compose logs --tail 30 piggy-api || true
  rollback
}

main "$@"; exit
