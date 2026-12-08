#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# My Miracle Pay dev, on etabets' dev box (EC2 "etabets-dev-box"). MMP runs as
# its own compose project in /opt/mmp; etabets' Caddy routes dev.mymiraclepay.com
# to it. The box itself (create/start/stop) stays etabets' dev-box.py's job.
#
#   ./dev-box.sh setup <env-file>   once, and whenever settings change:
#                                   SSM /mmp-dev/app/*, postgres password,
#                                   backup bucket, log group, box role access
#   ./dev-box.sh deploy <image>     push compose files + deploy that image (CI uses this)
#   ./dev-box.sh run <box.sh args>  e.g. run status | run migrate | run backup
#   ./dev-box.sh logs [web|postgres]
#   ./dev-box.sh shell              SSM session on the box (needs the session-manager plugin)
# ─────────────────────────────────────────────────────────────────────────────
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/config.sh"

BOX_DIR="$ROOT/infra/dev-box"
BOX_FILES=(docker-compose.yml mmp.caddy box.sh)
BACKUP_BUCKET="mmp-dev-backups-${ACCOUNT_ID}"

box_instance() {
  local out
  out=$(aws ec2 describe-instances \
    --filters "Name=tag:Name,Values=${ETB_DEV_BOX}" "Name=instance-state-name,Values=pending,running,stopping,stopped" \
    --query 'Reservations[].Instances[0].[InstanceId,State.Name,PublicIpAddress]' --output text | head -1)
  none "$out" && die "no ${ETB_DEV_BOX} instance — etabets' dev box must exist first"
  echo "$out"
}

require_running_box() {
  read -r BOX_ID BOX_STATE BOX_IP <<<"$(box_instance)"
  [ "$BOX_STATE" = running ] || die "${ETB_DEV_BOX} is ${BOX_STATE}. Start it from the etabets repo: python infra/aws/dev-box.py start"
}

# Run a shell script on the box over SSM Run Command, print its output, fail on failure.
ssm_run() { # script title [timeout]
  local script=$1 title=$2 timeout=${3:-1200} params id status out err
  params=$(tmpfile)
  # Built with python so no quoting in the script can break the JSON.
  printf '%s' "$script" > "$params.sh"
  "$PY" - "$(winpath "$params.sh")" "$(winpath "$params")" "$timeout" <<'PY'
import json, sys
script = open(sys.argv[1], encoding="utf-8").read()
json.dump({"commands": [script], "executionTimeout": [sys.argv[3]]}, open(sys.argv[2], "w"))
PY
  rm -f "$params.sh"
  id=$(aws ssm send-command --instance-ids "$BOX_ID" --document-name AWS-RunShellScript \
    --comment "${title:0:100}" --parameters "file://$(winpath "$params")" \
    --query Command.CommandId --output text)
  log "$title (command $id)"
  local deadline=$(( $(date +%s) + timeout + 120 ))
  status=Pending
  while [ "$(date +%s)" -lt "$deadline" ]; do
    sleep 4
    status=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$BOX_ID" \
      --query Status --output text 2>/dev/null || echo Pending)
    case "$status" in Pending|InProgress|Delayed|Cancelling) continue ;; esac
    break
  done
  out=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$BOX_ID" --query StandardOutputContent --output text 2>/dev/null || true)
  err=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$BOX_ID" --query StandardErrorContent --output text 2>/dev/null || true)
  echo "$out" | sed 's/^/    /'
  if [ "$status" != Success ]; then
    echo "$err" | tail -40 | sed 's/^/    /'
    die "$title: $status"
  fi
}

push_files_script() {
  echo "set -euo pipefail"
  echo "mkdir -p /opt/mmp/env && chmod 700 /opt/mmp"
  local f payload
  for f in "${BOX_FILES[@]}"; do
    payload=$(tr -d '\r' < "$BOX_DIR/$f" | base64 | tr -d '\n')
    echo "echo '$payload' | base64 -d > /opt/mmp/$f"
  done
  echo "chmod 755 /opt/mmp/box.sh"
}

# ── setup ────────────────────────────────────────────────────────────────────
do_setup() {
  local env_file=${1:-}
  [ -n "$env_file" ] || die "usage: ./dev-box.sh setup <env-file>   (e.g. ~/mmp-dev.env, see .env.example)"
  read -r BOX_ID BOX_STATE BOX_IP <<<"$(box_instance)"
  log "dev box $BOX_ID ($BOX_STATE, $BOX_IP)"

  # App settings. DATABASE_URL is set by docker-compose from the box's own postgres.
  SKIP_KEYS="DATABASE_URL" push_env_file "$env_file" "/mmp-dev/app"

  if param_exists /mmp-dev/box/POSTGRES_PASSWORD; then skip "postgres password"; else
    put_param /mmp-dev/box/POSTGRES_PASSWORD "$(random_secret 24)"; ok "postgres password (generated)"
  fi

  if aws s3api head-bucket --bucket "$BACKUP_BUCKET" >/dev/null 2>&1; then skip "bucket $BACKUP_BUCKET"; else
    aws s3api create-bucket --bucket "$BACKUP_BUCKET" \
      --create-bucket-configuration "LocationConstraint=$AWS_REGION" >/dev/null
    aws s3api put-public-access-block --bucket "$BACKUP_BUCKET" --public-access-block-configuration \
      BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
    local lc; lc=$(tmpfile)
    echo '{"Rules":[{"ID":"expire-30d","Status":"Enabled","Filter":{"Prefix":"mmp-dev/"},"Expiration":{"Days":30}}]}' > "$lc"
    aws s3api put-bucket-lifecycle-configuration --bucket "$BACKUP_BUCKET" --lifecycle-configuration "file://$(winpath "$lc")" >/dev/null
    ok "bucket $BACKUP_BUCKET (private, 30-day expiry)"
  fi
  put_param /mmp-dev/box/BACKUP_BUCKET "$BACKUP_BUCKET"

  if aws logs describe-log-groups --log-group-name-prefix "$DEV_LOG_GROUP" --query 'logGroups[0].logGroupName' --output text | grep -q "$DEV_LOG_GROUP"; then
    skip "log group $DEV_LOG_GROUP"
  else
    aws logs create-log-group --log-group-name "$DEV_LOG_GROUP"
    aws logs put-retention-policy --log-group-name "$DEV_LOG_GROUP" --retention-in-days 14
    ok "log group $DEV_LOG_GROUP (14 days)"
  fi

  # What MMP's containers need from the box's instance role. Its own inline
  # policy on etabets' role, so etabets' scripts never overwrite it.
  local pol; pol=$(tmpfile)
  cat > "$pol" <<JSON
{"Version":"2012-10-17","Statement":[
 {"Effect":"Allow","Action":["ssm:GetParameter","ssm:GetParameters","ssm:GetParametersByPath"],"Resource":"arn:aws:ssm:${AWS_REGION}:${ACCOUNT_ID}:parameter/mmp-dev/*"},
 {"Effect":"Allow","Action":["ecr:BatchGetImage","ecr:GetDownloadUrlForLayer","ecr:BatchCheckLayerAvailability"],"Resource":"arn:aws:ecr:${AWS_REGION}:${ACCOUNT_ID}:repository/${ECR_REPO}"},
 {"Effect":"Allow","Action":"ecr:GetAuthorizationToken","Resource":"*"},
 {"Effect":"Allow","Action":["logs:CreateLogStream","logs:PutLogEvents","logs:DescribeLogStreams"],"Resource":"arn:aws:logs:${AWS_REGION}:${ACCOUNT_ID}:log-group:${DEV_LOG_GROUP}:*"},
 {"Effect":"Allow","Action":["s3:PutObject","s3:GetObject","s3:ListBucket"],"Resource":["arn:aws:s3:::${BACKUP_BUCKET}","arn:aws:s3:::${BACKUP_BUCKET}/*"]}
]}
JSON
  aws iam put-role-policy --role-name "$ETB_DEV_BOX_ROLE" --policy-name mmp-access --policy-document "file://$(winpath "$pol")"
  ok "role $ETB_DEV_BOX_ROLE: mmp-access policy"

  save_state dev BOX_ID "$BOX_ID"
  save_state dev BOX_IP "$BOX_IP"
  echo
  log "Next:"
  echo "  1. DNS: A record ${DEV_DOMAIN} → ${BOX_IP} (DNS only, no proxy)."
  echo "  2. ZReload: whitelist ${BOX_IP} too, or keep ZRELOAD_MOCK=true on dev."
  echo "  3. Deploy etabets once with the box-edge Caddy change (infra/dev-box/README.md)."
  echo "  4. Deploy MMP: run the 'Deploy Dev' workflow, or ./dev-box.sh deploy <image>."
}

do_deploy() {
  local image=${1:-}
  [ -n "$image" ] || die "usage: ./dev-box.sh deploy <account>.dkr.ecr.<region>.amazonaws.com/${ECR_REPO}:<tag>"
  require_running_box
  ssm_run "$(push_files_script)
/opt/mmp/box.sh deploy --image '$image'" "deploy $image to the dev box" 1200
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://${DEV_DOMAIN}/api/health" || true)
  log "https://${DEV_DOMAIN}/api/health → ${code:-unreachable}"
}

do_run() {
  require_running_box
  ssm_run "/opt/mmp/box.sh $*" "box.sh $*" 900
}

do_logs() {
  aws logs tail "$DEV_LOG_GROUP" --log-stream-names "${1:-web}" --since 30m --follow
}

do_shell() {
  require_running_box
  aws ssm start-session --target "$BOX_ID"
}

cmd=${1:-}; shift || true
case "$cmd" in
  setup)  do_setup "$@" ;;
  deploy) do_deploy "$@" ;;
  run)    do_run "$@" ;;
  logs)   do_logs "$@" ;;
  shell)  do_shell ;;
  *) sed -n '2,17p' "$0"; exit 2 ;;
esac
