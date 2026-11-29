#!/usr/bin/env bash
# Runs ON the EC2 server (GitHub Actions copies it there with docker-compose.yml and starts it).
#   deploy/remote-deploy.sh <image-repo> <tag>      e.g. ghcr.io/english-bridgeway/english-bridgeway 3f2c1ab...
#   deploy/remote-deploy.sh --rollback              go back to the images that ran before the last deploy
#
# 1. checks .env for unsafe settings   2. backs up the database   3. pulls the new images
# 4. restarts the API and website      5. waits for /api/health
# 6. if the new version isn't healthy, starts the previous images again and fails.
set -Eeuo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"
STATE_DIR="$APP_DIR/.deploy"
ROLLBACK_REPO="english-bridgeway-rollback"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-180}"
mkdir -p "$STATE_DIR"
chmod 700 "$STATE_DIR"

log() { printf '\n==> %s\n' "$*"; }
warn() { printf '::warning::%s\n' "$*"; }
die() { printf '::error::%s\n' "$*"; exit 1; }

# One deploy at a time.
exec 9>"$STATE_DIR/lock"
flock -n 9 || die "Another deploy is running on this server."

[ -f .env ] || die "$APP_DIR/.env is missing. Copy .env.docker.example to .env and fill it in (docs/DEPLOY.md)."
chmod 600 .env

env_get() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true; }
env_set() {
  if grep -qE "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else printf '%s=%s\n' "$1" "$2" >> .env; fi
}

preflight() {
  log "Checking .env"
  local jwt pg site
  jwt="$(env_get JWT_SECRET)"; pg="$(env_get POSTGRES_PASSWORD)"; site="$(env_get PUBLIC_SITE_URL)"
  [ "${#jwt}" -ge 32 ] || die "JWT_SECRET must be at least 32 characters (openssl rand -hex 32)."
  if [ -z "$pg" ] || [ "$pg" = "postgres" ]; then
    warn "POSTGRES_PASSWORD is the default. Change it (docs/DEPLOY.md, 'Rotate the database password')."
  fi
  case "$site" in https://*) ;; *) warn "PUBLIC_SITE_URL should be your https:// address (now: '${site:-empty}')." ;; esac
  [ "$(env_get CASHFREE_ENV)" = "production" ] || warn "CASHFREE_ENV is not 'production' (fine while testing payments)."
}

health() {
  local port deadline
  port="$(env_get WEB_PORT)"; port="${port:-8080}"
  deadline=$(( $(date +%s) + HEALTH_TIMEOUT ))
  while [ "$(date +%s)" -lt "$deadline" ]; do
    if curl -fsS --max-time 5 "http://127.0.0.1:${port}/api/health" 2>/dev/null | grep -q '"ok":true' \
      && curl -fsS --max-time 10 -o /dev/null "http://127.0.0.1:${port}/"; then
      return 0
    fi
    sleep 3
  done
  return 1
}

backup() {
  if [ -z "$(docker compose ps -q db 2>/dev/null)" ]; then
    log "No running database yet, skipping the backup"
    return 0
  fi
  log "Backing up the database"
  "$APP_DIR/deploy/backup.sh" "pre-deploy"
}

# Tags the images that are running now, so a failed deploy (or --rollback) can go back to them,
# whatever built them (an older CI deploy or `docker compose up --build` by hand).
remember_running() {
  local svc cid img
  for svc in server web; do
    cid="$(docker compose ps -q "$svc" 2>/dev/null || true)"
    [ -n "$cid" ] || continue
    img="$(docker inspect --format '{{.Image}}' "$cid")"
    docker tag "$img" "$ROLLBACK_REPO/$svc:previous"
  done
}

start() { # <repo> <tag>
  IMAGE_REPO="$1" IMAGE_TAG="$2" docker compose up -d --no-build --wait --wait-timeout "$HEALTH_TIMEOUT" server web 2>&1 || true
}

rollback() {
  if ! docker image inspect "$ROLLBACK_REPO/server:previous" >/dev/null 2>&1; then
    die "No previous images to roll back to."
  fi
  log "Rolling back to the previous images"
  start "$ROLLBACK_REPO" previous
  if health; then
    env_set IMAGE_REPO "$ROLLBACK_REPO"; env_set IMAGE_TAG previous
    echo "Rolled back; the previous version is serving again."
  else
    docker compose logs --tail 80 server web || true
    die "The previous version is not healthy either. Check: docker compose logs server"
  fi
}

if [ "${1:-}" = "--rollback" ]; then
  rollback
  exit 0
fi

REPO="${1:?usage: remote-deploy.sh <image-repo> <tag> | --rollback}"
TAG="${2:?usage: remote-deploy.sh <image-repo> <tag> | --rollback}"
[[ "$REPO" =~ ^[a-z0-9.:/_-]+$ && "$TAG" =~ ^[A-Za-z0-9._-]+$ ]] || die "Bad image name or tag."

preflight
backup

log "Pulling $REPO/{server,web}:$TAG"
IMAGE_REPO="$REPO" IMAGE_TAG="$TAG" docker compose pull server web

remember_running

log "Starting the new version"
start "$REPO" "$TAG"
if health; then
  # Plain `docker compose up -d` (and `restart`) by hand keeps using these images.
  env_set IMAGE_REPO "$REPO"; env_set IMAGE_TAG "$TAG"
  echo "$REPO:$TAG $(date -u +%FT%TZ)" >> "$STATE_DIR/history"
  log "Deployed $TAG"
  docker image prune -f >/dev/null || true
  # Keep the 3 newest CI images of each service, delete older ones.
  for svc in server web; do
    # `|| true`: grep finds nothing on the first deploy, and with pipefail that would fail the run.
    { docker image ls "$REPO/$svc" --format '{{.Tag}}' | grep -vx "$TAG" || true; } | tail -n +3 | while read -r old; do
      docker image rm "$REPO/$svc:$old" >/dev/null 2>&1 || true
    done
  done
  exit 0
fi

echo "::error::The new version did not become healthy within ${HEALTH_TIMEOUT}s. Last logs:"
docker compose logs --tail 80 server web || true
rollback
exit 1
