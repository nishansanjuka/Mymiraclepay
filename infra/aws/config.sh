#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Shared settings for My Miracle Pay's AWS scripts. Sourced, never run.
#
# MMP lives in the etabets AWS account and region but owns its own resources,
# all named mmp-*. It borrows three things from etabets, looked up by name:
#   - the dev box (EC2 "etabets-dev-box")           for dev
#   - the prod VPC, private subnets and ALB          for prod
#   - the prod RDS instance (own database + user)    for prod
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

# Git Bash on Windows rewrites "/mmp-prod/..." style arguments into Windows paths.
export MSYS_NO_PATHCONV=1
export AWS_PAGER=""

# A real python (Windows' "python3" is a Store stub).
if python3 -c 1 >/dev/null 2>&1; then PY=python3; elif python -c 1 >/dev/null 2>&1; then PY=python; else
  echo "[mmp] python 3 is required" >&2; exit 1; fi

AWS_REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION AWS_DEFAULT_REGION="$AWS_REGION"
ACCOUNT_ID="${ACCOUNT_ID:-$(aws sts get-caller-identity --query Account --output text)}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
STATE_DIR="$HERE/.state"
mkdir -p "$STATE_DIR"

# ── names ────────────────────────────────────────────────────────────────────
APP=mmp
GITHUB_REPO="${GITHUB_REPO:-nishansanjuka/Mymiraclepay}"
ECR_REPO=mymiraclepay
CI_ROLE=mmp-github-deploy

# etabets resources MMP borrows
ETB_DEV_BOX=etabets-dev-box
ETB_DEV_BOX_ROLE=etabets-dev-box-role
ETB_PROD_ALB=etabets-prod-alb
ETB_PROD_VPC_NAME=etabets-prod-vpc
ETB_PROD_DB=etabets-prod-db
ETB_PROD_DB_URL_PARAM=/etabets-prod/api/DATABASE_URL

# MMP prod
PROD_CLUSTER=mmp-prod
PROD_SERVICE=mmp-prod-web
PROD_FAMILY=mmp-prod-web
PROD_EXEC_ROLE=mmp-prod-ecs-execution-role
PROD_TASK_ROLE=mmp-prod-task-role
PROD_SG=mmp-prod-sg
PROD_TG=mmp-prod-tg
PROD_LOG_GROUP=/ecs/mmp-prod
PROD_DOMAINS="${PROD_DOMAINS:-mymiraclepay.com www.mymiraclepay.com}"
PROD_RULE_PRIORITY="${PROD_RULE_PRIORITY:-30}"
PROD_DB_NAME=mymiraclepay
PROD_DB_USER=mmp_app

# MMP dev
DEV_DOMAIN="${DEV_DOMAIN:-dev.mymiraclepay.com}"
DEV_LOG_GROUP=/dev-box/mmp-dev

# ── helpers ──────────────────────────────────────────────────────────────────
log()  { echo -e "\033[36m[mmp]\033[0m $*"; }
ok()   { echo -e "  \033[32m→\033[0m $*"; }
skip() { echo -e "  \033[90m$* (exists)\033[0m"; }
die()  { echo -e "\033[31m[mmp] $*\033[0m" >&2; exit 1; }

# A path the aws CLI can read: Windows' aws.exe needs C:/..., Linux takes it as is.
winpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }

# Temp files live next to the scripts (gitignored) so both bash and aws.exe can see them.
tmpfile() { local f; f="$STATE_DIR/tmp-$$-$RANDOM${1:-.json}"; : > "$f"; echo "$f"; }
cleanup_tmp() { rm -f "$STATE_DIR"/tmp-$$-* 2>/dev/null || true; }
trap cleanup_tmp EXIT

none() { [ -z "$1" ] || [ "$1" = "None" ] || [ "$1" = "null" ]; }

state_file() { echo "$STATE_DIR/mmp-${1}-${ACCOUNT_ID}-${AWS_REGION}.env"; }
save_state() { # env key value
  local f; f=$(state_file "$1"); touch "$f"
  grep -v "^$2=" "$f" > "$f.tmp" || true; echo "$2=$3" >> "$f.tmp"; mv "$f.tmp" "$f"
}

# Put one SSM SecureString, overwriting.
put_param() { # name value
  local f; f=$(tmpfile .txt); printf '%s' "$2" > "$f"
  aws ssm put-parameter --name "$1" --type SecureString --overwrite \
    --value "file://$(winpath "$f")" >/dev/null
  rm -f "$f"
}
param_exists() { aws ssm get-parameter --name "$1" >/dev/null 2>&1; }
get_param() { aws ssm get-parameter --name "$1" --with-decryption --query Parameter.Value --output text; }

# KEY=VALUE lines of an env file → SSM under a path. Skips blanks, comments,
# and the keys listed in $SKIP_KEYS (space separated).
push_env_file() { # file ssm-path
  local file=$1 path=$2 n=0
  [ -f "$file" ] || die "env file not found: $file"
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
    local key="${line%%=*}" value="${line#*=}"
    key="$(echo "$key" | xargs)"
    [[ " ${SKIP_KEYS:-} " == *" $key "* ]] && continue
    value="${value%\"}"; value="${value#\"}"; value="${value%\'}"; value="${value#\'}"
    put_param "$path/$key" "$value"
    n=$((n + 1))
  done < "$file"
  ok "$n settings → SSM $path/"
}

random_secret() { "$PY" -c "import secrets;print(secrets.token_urlsafe(${1:-32}))"; }
