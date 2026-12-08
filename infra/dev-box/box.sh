#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Runs ON the shared dev box (/opt/mmp/box.sh). infra/aws/dev-box.sh and the dev
# CI workflow call it over SSM Run Command; nothing reaches the box over SSH.
#
#   box.sh sync-env                SSM /mmp-dev/app/* → env/web.env
#   box.sh deploy [--image IMG]    pull, migrate, start, wait healthy, route Caddy
#   box.sh migrate                 apply drizzle migrations with the current image
#   box.sh backup                  pg_dump → s3://<MMP_BACKUP_BUCKET>/mmp-dev/
#   box.sh status
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

DIR=/opt/mmp
PREFIX=mmp-dev
SITES=/opt/box-sites
cd "$DIR"
mkdir -p env

TOKEN=$(curl -sf -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
REGION=$(curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/region)
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY="${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com"
export AWS_REGION="$REGION" AWS_DEFAULT_REGION="$REGION"

log() { echo "[mmp] $*"; }

set_var() {
  local key=$1 value=$2
  touch .env
  grep -v "^${key}=" .env > .env.tmp || true
  echo "${key}=${value}" >> .env.tmp
  mv .env.tmp .env
}
get_var() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- || true; }
param() { aws ssm get-parameter --name "$1" --with-decryption --query Parameter.Value --output text; }

sync_env() {
  aws ssm get-parameters-by-path --path "/${PREFIX}/app" --recursive --with-decryption \
    --query 'Parameters[].[Name,Value]' --output json > env/.web.json
  python3 - env/.web.json env/web.env <<'PY'
import json, sys
rows = json.load(open(sys.argv[1]))
out = []
for name, value in rows:
    key = name.rsplit("/", 1)[-1]
    if "'" not in value and "\n" not in value:
        out.append(f"{key}='{value}'")
    else:
        esc = value.replace("\\", "\\\\").replace('"', '\\"').replace("$", "$$").replace("\n", "\\n")
        out.append(f'{key}="{esc}"')
open(sys.argv[2], "w").write("\n".join(out) + "\n")
print(f"[mmp] {sys.argv[2]}: {len(out)} settings")
PY
  rm -f env/.web.json
  chmod 600 env/web.env
  set_var POSTGRES_PASSWORD "$(param "/${PREFIX}/box/POSTGRES_PASSWORD")"
  set_var AWS_REGION "$REGION"
  chmod 600 .env
}

ensure_edge() {
  # Shared with etabets' Caddy. Whichever stack starts first creates it.
  docker network inspect box-edge >/dev/null 2>&1 || docker network create box-edge >/dev/null
}

ecr_login() {
  aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY" >/dev/null
}

wait_for_db() {
  for _ in $(seq 1 60); do
    docker compose exec -T postgres pg_isready -U mmp -d mymiraclepay >/dev/null 2>&1 && return 0
    sleep 2
  done
  log "postgres did not become ready"; return 1
}

migrate() {
  docker compose up -d postgres
  wait_for_db
  log "running migrations ($(get_var WEB_IMAGE))"
  docker compose run --rm --no-deps web node migrator/migrate.mjs
}

wait_healthy() {
  local deadline=$(( $(date +%s) + ${1:-180} ))
  while [ "$(date +%s)" -lt "$deadline" ]; do
    if docker compose exec -T web wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
      log "web healthy"; return 0
    fi
    sleep 5
  done
  log "web not healthy after ${1:-180}s"
  docker compose ps
  docker compose logs --tail 50 web || true
  return 1
}

route() {
  # Hand our hostname to etabets' Caddy, then reload it. Skipped (with a warning)
  # until etabets' Caddy imports /opt/box-sites — see infra/dev-box/README.md.
  mkdir -p "$SITES"
  install -m 644 "$DIR/mmp.caddy" "$SITES/mmp.caddy"
  local caddy
  caddy=$(docker ps -q --filter label=com.docker.compose.project=etabets-dev --filter label=com.docker.compose.service=caddy | head -1)
  if [ -z "$caddy" ]; then
    log "WARNING: etabets' caddy is not running; dev.mymiraclepay.com is not routed yet"
    return 0
  fi
  if ! docker exec "$caddy" test -f /etc/caddy/sites/mmp.caddy; then
    log "WARNING: etabets' caddy does not mount /opt/box-sites yet; deploy etabets with the box-edge change"
    return 0
  fi
  docker exec "$caddy" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  log "caddy reloaded"
}

deploy() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --image) set_var WEB_IMAGE "$2"; shift 2 ;;
      *) log "unknown option $1"; exit 2 ;;
    esac
  done
  [ -n "$(get_var WEB_IMAGE)" ] || { log "WEB_IMAGE is not set — pass it once with --image"; exit 2; }

  sync_env
  ensure_edge
  ecr_login
  docker compose pull --quiet
  migrate
  docker compose up -d --remove-orphans
  wait_healthy 180
  route
  docker image prune -af --filter "until=72h" --filter "reference=${REGISTRY}/mymiraclepay" >/dev/null || true
  status
}

backup() {
  local bucket key
  bucket=$(param "/${PREFIX}/box/BACKUP_BUCKET")
  key="mmp-dev/mmp-dev-$(date -u +%Y%m%d-%H%M%S).dump"
  docker compose exec -T postgres pg_dump -U mmp -d mymiraclepay -Fc | aws s3 cp - "s3://${bucket}/${key}"
  log "backup → s3://${bucket}/${key}"
}

status() {
  docker compose ps --format 'table {{.Service}}\t{{.State}}\t{{.Health}}\t{{.Image}}'
  free -m | awk 'NR<=2'
}

cmd=${1:-status}; shift || true
case "$cmd" in
  sync-env) sync_env ;;
  deploy)   deploy "$@" ;;
  migrate)  sync_env; ensure_edge; ecr_login; migrate ;;
  backup)   backup ;;
  status)   status ;;
  *) echo "usage: box.sh sync-env|deploy|migrate|backup|status"; exit 2 ;;
esac
