#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# My Miracle Pay prod: Fargate in its own cluster, inside etabets' prod VPC,
# served by etabets' prod ALB on its own hostnames, with its own database and
# user on etabets' prod RDS instance. Idempotent: re-run after each manual step.
#
#   ./prod.sh <env-file>        e.g. ./prod.sh ~/mmp-prod.env
#
# Steps (each skipped when already done):
#   1. look up etabets' VPC, private subnets, ALB, RDS
#   2. security group, RDS access, log group, roles, cluster
#   3. app settings → SSM /mmp-prod/app/* (DATABASE_URL excluded)
#   4. database + user on the RDS instance (one-off Fargate task) → DATABASE_URL
#   5. target group, ACM certificate (DNS validation: manual), ALB host rule
#   6. ECS service, once an image has been registered by the Deploy Prod workflow
# ─────────────────────────────────────────────────────────────────────────────
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/config.sh"
ENV_FILE=${1:-}
[ -n "$ENV_FILE" ] || die "usage: ./prod.sh <env-file>   (see .env.example; SITE_URL=https://mymiraclepay.com)"

# ── 1. etabets' network, ALB and database ───────────────────────────────────
log "1. looking up etabets prod resources"
VPC_ID=$(aws ec2 describe-vpcs --filters "Name=tag:Name,Values=${ETB_PROD_VPC_NAME}" --query 'Vpcs[0].VpcId' --output text)
none "$VPC_ID" && die "VPC ${ETB_PROD_VPC_NAME} not found"
SUBNETS=$(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" "Name=tag:Name,Values=etabets-prod-private-*" \
  --query 'Subnets[].SubnetId' --output text | tr '\t' ',')
none "$SUBNETS" && die "no etabets-prod-private-* subnets in $VPC_ID"
ALB_ARN=$(aws elbv2 describe-load-balancers --names "$ETB_PROD_ALB" --query 'LoadBalancers[0].LoadBalancerArn' --output text)
ALB_DNS=$(aws elbv2 describe-load-balancers --names "$ETB_PROD_ALB" --query 'LoadBalancers[0].DNSName' --output text)
ALB_SGS=$(aws elbv2 describe-load-balancers --names "$ETB_PROD_ALB" --query 'LoadBalancers[0].SecurityGroups' --output text)
LISTENER=$(aws elbv2 describe-listeners --load-balancer-arn "$ALB_ARN" --query 'Listeners[?Port==`443`].ListenerArn | [0]' --output text)
none "$LISTENER" && die "${ETB_PROD_ALB} has no HTTPS listener"
DB_HOST=${DB_HOST:-$(aws rds describe-db-instances --db-instance-identifier "$ETB_PROD_DB" --query 'DBInstances[0].Endpoint.Address' --output text)}
DB_SGS=${DB_SGS:-$(aws rds describe-db-instances --db-instance-identifier "$ETB_PROD_DB" --query 'DBInstances[0].VpcSecurityGroups[].VpcSecurityGroupId' --output text)}
NAT_IP=$(aws ec2 describe-nat-gateways --filter "Name=vpc-id,Values=$VPC_ID" "Name=state,Values=available" \
  --query 'NatGateways[0].NatGatewayAddresses[0].PublicIp' --output text)
ok "vpc $VPC_ID, subnets $SUBNETS"
ok "alb $ETB_PROD_ALB ($ALB_DNS), rds $DB_HOST, outbound IP $NAT_IP"
for k in VPC_ID SUBNETS ALB_ARN ALB_DNS LISTENER DB_HOST NAT_IP; do save_state prod "$k" "${!k}"; done

# ── 2. security group, RDS access, logs, roles, cluster ─────────────────────
log "2. network access, roles, cluster"
SG_ID=$(aws ec2 describe-security-groups --filters "Name=group-name,Values=$PROD_SG" "Name=vpc-id,Values=$VPC_ID" \
  --query 'SecurityGroups[0].GroupId' --output text)
if none "$SG_ID"; then
  SG_ID=$(aws ec2 create-security-group --group-name "$PROD_SG" --vpc-id "$VPC_ID" \
    --description "My Miracle Pay web tasks: 3000 from the etabets ALB only" --query GroupId --output text)
  ok "security group $SG_ID"
else skip "security group $SG_ID"; fi
save_state prod SG_ID "$SG_ID"

allow() { # group port source-group what
  if aws ec2 authorize-security-group-ingress --group-id "$1" --protocol tcp --port "$2" --source-group "$3" >/dev/null 2>&1; then
    ok "$4"; else skip "$4"; fi
}
for alb_sg in $ALB_SGS; do allow "$SG_ID" 3000 "$alb_sg" "tcp/3000 from ALB $alb_sg"; done
for db_sg in $DB_SGS; do allow "$db_sg" 5432 "$SG_ID" "RDS $db_sg: tcp/5432 from $PROD_SG"; done

if aws logs describe-log-groups --log-group-name-prefix "$PROD_LOG_GROUP" --query 'logGroups[0].logGroupName' --output text | grep -q "$PROD_LOG_GROUP"; then
  skip "log group $PROD_LOG_GROUP"
else
  aws logs create-log-group --log-group-name "$PROD_LOG_GROUP"
  aws logs put-retention-policy --log-group-name "$PROD_LOG_GROUP" --retention-in-days 30
  ok "log group $PROD_LOG_GROUP (30 days)"
fi

ECS_TRUST=$(tmpfile)
echo '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ecs-tasks.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > "$ECS_TRUST"
for role in "$PROD_EXEC_ROLE" "$PROD_TASK_ROLE"; do
  if aws iam get-role --role-name "$role" >/dev/null 2>&1; then skip "role $role"; else
    aws iam create-role --role-name "$role" --assume-role-policy-document "file://$(winpath "$ECS_TRUST")" >/dev/null
    ok "role $role"
  fi
done
aws iam attach-role-policy --role-name "$PROD_EXEC_ROLE" \
  --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy
EXEC_POL=$(tmpfile)
# The etabets master URL is read only by the one-off database setup task (step 4).
cat > "$EXEC_POL" <<JSON
{"Version":"2012-10-17","Statement":[
 {"Effect":"Allow","Action":["ssm:GetParameters","ssm:GetParameter"],"Resource":[
   "arn:aws:ssm:${AWS_REGION}:${ACCOUNT_ID}:parameter/mmp-prod/*",
   "arn:aws:ssm:${AWS_REGION}:${ACCOUNT_ID}:parameter${ETB_PROD_DB_URL_PARAM}"]}
]}
JSON
aws iam put-role-policy --role-name "$PROD_EXEC_ROLE" --policy-name ssm-secrets --policy-document "file://$(winpath "$EXEC_POL")"
ok "role $PROD_EXEC_ROLE: task execution + SSM /mmp-prod/*"

if [ "$(aws ecs describe-clusters --clusters "$PROD_CLUSTER" --query 'clusters[0].status' --output text)" = ACTIVE ]; then
  skip "cluster $PROD_CLUSTER"
else
  aws ecs create-cluster --cluster-name "$PROD_CLUSTER" --capacity-providers FARGATE --default-capacity-provider-strategy capacityProvider=FARGATE >/dev/null
  ok "cluster $PROD_CLUSTER"
fi

# ── 3. app settings ──────────────────────────────────────────────────────────
log "3. app settings"
SKIP_KEYS="DATABASE_URL" push_env_file "$ENV_FILE" "/mmp-prod/app"

# ── 4. database + user ───────────────────────────────────────────────────────
log "4. database"
if param_exists /mmp-prod/app/DATABASE_URL; then
  skip "database $PROD_DB_NAME (DATABASE_URL already set)"
else
  if ! param_exists /mmp-prod/db/PASSWORD; then put_param /mmp-prod/db/PASSWORD "$(random_secret 24)"; fi
  # Wait for IAM to propagate the role just created.
  sleep 10
  DBINIT=$(tmpfile)
  DBINIT_SH=$(tmpfile .sh)
  # Runs in postgres:18-alpine. psql (libpq) rejects node-postgres' uselibpqcompat flag.
  cat > "$DBINIT_SH" <<SH
set -e
URL=\$(echo "\$MASTER_URL" | sed -e 's/[&?]uselibpqcompat=true//')
psql "\$URL" -v ON_ERROR_STOP=1 -v pw="\$APP_PASSWORD" <<'SQL'
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${PROD_DB_USER}') THEN CREATE ROLE ${PROD_DB_USER} LOGIN; END IF;
END \$\$;
ALTER ROLE ${PROD_DB_USER} WITH LOGIN PASSWORD :'pw';
GRANT ${PROD_DB_USER} TO CURRENT_USER;
SELECT 'CREATE DATABASE ${PROD_DB_NAME} OWNER ${PROD_DB_USER}'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${PROD_DB_NAME}') \gexec
REVOKE ALL ON DATABASE ${PROD_DB_NAME} FROM PUBLIC;
GRANT ALL ON DATABASE ${PROD_DB_NAME} TO ${PROD_DB_USER};
SQL
echo dbinit-ok
SH
  "$PY" - "$(winpath "$DBINIT_SH")" "$(winpath "$DBINIT")" <<PY
import json, sys
script = open(sys.argv[1], encoding="utf-8").read()
ssm = "arn:aws:ssm:${AWS_REGION}:${ACCOUNT_ID}:parameter"
json.dump({
  "family": "mmp-prod-dbinit", "networkMode": "awsvpc", "requiresCompatibilities": ["FARGATE"],
  "cpu": "256", "memory": "512",
  "executionRoleArn": "arn:aws:iam::${ACCOUNT_ID}:role/${PROD_EXEC_ROLE}",
  "containerDefinitions": [{
    "name": "psql", "image": "public.ecr.aws/docker/library/postgres:18-alpine", "essential": True,
    "secrets": [{"name": "MASTER_URL", "valueFrom": ssm + "${ETB_PROD_DB_URL_PARAM}"},
                {"name": "APP_PASSWORD", "valueFrom": ssm + "/mmp-prod/db/PASSWORD"}],
    "entryPoint": ["sh", "-c"], "command": [script],
    "logConfiguration": {"logDriver": "awslogs", "options": {
      "awslogs-group": "${PROD_LOG_GROUP}", "awslogs-region": "${AWS_REGION}", "awslogs-stream-prefix": "dbinit"}},
  }],
}, open(sys.argv[2], "w"))
PY
  TD=$(aws ecs register-task-definition --cli-input-json "file://$(winpath "$DBINIT")" --query taskDefinition.taskDefinitionArn --output text)
  TASK=$(aws ecs run-task --cluster "$PROD_CLUSTER" --task-definition "$TD" --launch-type FARGATE \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SG_ID],assignPublicIp=DISABLED}" \
    --query 'tasks[0].taskArn' --output text)
  ok "database setup task started; waiting"
  aws ecs wait tasks-stopped --cluster "$PROD_CLUSTER" --tasks "$TASK"
  EXIT=$(aws ecs describe-tasks --cluster "$PROD_CLUSTER" --tasks "$TASK" --query 'tasks[0].containers[0].exitCode' --output text)
  aws logs tail "$PROD_LOG_GROUP" --log-stream-name-prefix dbinit --since 15m | sed 's/^/    /' || true
  [ "$EXIT" = 0 ] || die "database setup failed (exit $EXIT): $(aws ecs describe-tasks --cluster "$PROD_CLUSTER" --tasks "$TASK" --query 'tasks[0].stoppedReason' --output text)"
  aws ecs deregister-task-definition --task-definition "$TD" >/dev/null
  PW=$(get_param /mmp-prod/db/PASSWORD)
  put_param /mmp-prod/app/DATABASE_URL "postgresql://${PROD_DB_USER}:${PW}@${DB_HOST}:5432/${PROD_DB_NAME}?sslmode=require&uselibpqcompat=true"
  ok "database $PROD_DB_NAME, user $PROD_DB_USER → /mmp-prod/app/DATABASE_URL"
fi

# ── 5. target group, certificate, ALB rule ───────────────────────────────────
log "5. load balancer"
TG_ARN=$(aws elbv2 describe-target-groups --names "$PROD_TG" --query 'TargetGroups[0].TargetGroupArn' --output text 2>/dev/null || echo None)
if none "$TG_ARN"; then
  TG_ARN=$(aws elbv2 create-target-group --name "$PROD_TG" --protocol HTTP --port 3000 --vpc-id "$VPC_ID" \
    --target-type ip --health-check-path /api/health --health-check-interval-seconds 15 \
    --healthy-threshold-count 2 --unhealthy-threshold-count 3 --matcher HttpCode=200 \
    --query 'TargetGroups[0].TargetGroupArn' --output text)
  aws elbv2 modify-target-group-attributes --target-group-arn "$TG_ARN" \
    --attributes Key=deregistration_delay.timeout_seconds,Value=30 >/dev/null
  ok "target group $PROD_TG"
else skip "target group $PROD_TG"; fi
save_state prod TG_ARN "$TG_ARN"

read -r -a DOMAINS <<<"$PROD_DOMAINS"
CERT_ARN=$(aws acm list-certificates --query "CertificateSummaryList[?DomainName=='${DOMAINS[0]}'].CertificateArn | [0]" --output text)
if none "$CERT_ARN"; then
  CERT_ARN=$(aws acm request-certificate --domain-name "${DOMAINS[0]}" \
    ${DOMAINS[1]:+--subject-alternative-names "${DOMAINS[@]:1}"} \
    --validation-method DNS --query CertificateArn --output text)
  ok "certificate requested for ${DOMAINS[*]}"
  sleep 10
fi
save_state prod CERT_ARN "$CERT_ARN"
CERT_STATUS=$(aws acm describe-certificate --certificate-arn "$CERT_ARN" --query Certificate.Status --output text)
if [ "$CERT_STATUS" != ISSUED ]; then
  echo
  log "MANUAL STEP: add these DNS records (CNAME, DNS only), then re-run ./prod.sh $ENV_FILE"
  aws acm describe-certificate --certificate-arn "$CERT_ARN" \
    --query 'Certificate.DomainValidationOptions[].[DomainName,ResourceRecord.Name,ResourceRecord.Value]' --output text \
    | sort -u | awk '{printf "    %-24s %s  →  %s\n", $1, $2, $3}'
  echo "  certificate status: $CERT_STATUS"
  exit 0
fi
ok "certificate issued"

if aws elbv2 describe-listener-certificates --listener-arn "$LISTENER" --query 'Certificates[].CertificateArn' --output text | grep -q "$CERT_ARN"; then
  skip "certificate on the HTTPS listener"
else
  aws elbv2 add-listener-certificates --listener-arn "$LISTENER" --certificates "CertificateArn=$CERT_ARN" >/dev/null
  ok "certificate added to the HTTPS listener (SNI)"
fi

RULE_ARN=$(aws elbv2 describe-rules --listener-arn "$LISTENER" \
  --query "Rules[?Actions[0].TargetGroupArn=='${TG_ARN}'].RuleArn | [0]" --output text)
if none "$RULE_ARN"; then
  TAKEN=$(aws elbv2 describe-rules --listener-arn "$LISTENER" --query "Rules[?Priority=='${PROD_RULE_PRIORITY}'].RuleArn | [0]" --output text)
  none "$TAKEN" || die "ALB rule priority $PROD_RULE_PRIORITY is taken; re-run with PROD_RULE_PRIORITY=<free number>"
  HOSTS=$(printf '"%s",' "${DOMAINS[@]}"); HOSTS="[${HOSTS%,}]"
  COND=$(tmpfile)
  echo "[{\"Field\":\"host-header\",\"HostHeaderConfig\":{\"Values\":$HOSTS}}]" > "$COND"
  aws elbv2 create-rule --listener-arn "$LISTENER" --priority "$PROD_RULE_PRIORITY" \
    --conditions "file://$(winpath "$COND")" --actions "Type=forward,TargetGroupArn=$TG_ARN" >/dev/null
  ok "ALB rule: ${DOMAINS[*]} → $PROD_TG (priority $PROD_RULE_PRIORITY)"
else skip "ALB rule for $PROD_TG"; fi

# ── 6. service ───────────────────────────────────────────────────────────────
log "6. service"
SERVICE_STATUS=$(aws ecs describe-services --cluster "$PROD_CLUSTER" --services "$PROD_SERVICE" --query 'services[0].status' --output text)
if [ "$SERVICE_STATUS" = ACTIVE ]; then
  skip "service $PROD_SERVICE (deploys come from the Deploy Prod workflow)"
elif ! aws ecs describe-task-definition --task-definition "$PROD_FAMILY" >/dev/null 2>&1; then
  echo
  log "No task definition yet. Run the 'Deploy Prod' workflow once (it builds, registers and migrates),"
  log "then re-run ./prod.sh $ENV_FILE to create the service."
  exit 0
else
  aws ecs create-service --cluster "$PROD_CLUSTER" --service-name "$PROD_SERVICE" \
    --task-definition "$PROD_FAMILY" --desired-count "${PROD_DESIRED:-1}" --launch-type FARGATE \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SG_ID],assignPublicIp=DISABLED}" \
    --load-balancers "targetGroupArn=$TG_ARN,containerName=web,containerPort=3000" \
    --health-check-grace-period-seconds 60 \
    --deployment-configuration "minimumHealthyPercent=100,maximumPercent=200,deploymentCircuitBreaker={enable=true,rollback=true}" \
    --propagate-tags SERVICE >/dev/null
  ok "service $PROD_SERVICE; waiting until stable"
  aws ecs wait services-stable --cluster "$PROD_CLUSTER" --services "$PROD_SERVICE"
  ok "service stable"
fi

echo
log "Done. Still yours to do:"
echo "  DNS:      ${DOMAINS[*]} → CNAME ${ALB_DNS}"
echo "  ZReload:  whitelist outbound IP ${NAT_IP}"
echo "  Payments.lk webhook: https://${DOMAINS[0]}/api/webhooks/payments-lk  (payment.succeeded, payment.failed)"
echo "  Etabets:  MMP_BASE_URL=https://${DOMAINS[0]}  and the shared MMP_API_SECRET"
