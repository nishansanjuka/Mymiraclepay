#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Prints the prod task definition JSON for an image. One source for prod.sh and
# the Deploy Prod workflow, so the two can never register different shapes.
#
#   ./render-task-def.sh <image> > task-def.json
#
# Every SSM parameter under /mmp-prod/app/ becomes a container secret of the same
# name, so adding a setting is: put the parameter, deploy.
# ─────────────────────────────────────────────────────────────────────────────
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/config.sh"
IMAGE=${1:?usage: render-task-def.sh <image>}

NAMES=$(aws ssm describe-parameters \
  --parameter-filters "Key=Path,Option=Recursive,Values=/mmp-prod/app" \
  --query 'Parameters[].Name' --output json)

"$PY" - "$IMAGE" "$NAMES" "$ACCOUNT_ID" "$AWS_REGION" <<PY
import json, sys
image, names, account, region = sys.argv[1], json.loads(sys.argv[2]), sys.argv[3], sys.argv[4]
if "DATABASE_URL" not in {n.rsplit("/", 1)[-1] for n in names}:
    sys.exit("[mmp] /mmp-prod/app/DATABASE_URL is missing: run infra/aws/prod.sh first")
arn = lambda n: f"arn:aws:ssm:{region}:{account}:parameter{n}"
print(json.dumps({
  "family": "${PROD_FAMILY}",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "runtimePlatform": {"cpuArchitecture": "X86_64", "operatingSystemFamily": "LINUX"},
  "cpu": "${PROD_CPU:-256}",
  "memory": "${PROD_MEMORY:-512}",
  "executionRoleArn": f"arn:aws:iam::{account}:role/${PROD_EXEC_ROLE}",
  "taskRoleArn": f"arn:aws:iam::{account}:role/${PROD_TASK_ROLE}",
  "containerDefinitions": [{
    "name": "web",
    "image": image,
    "essential": True,
    "portMappings": [{"containerPort": 3000, "protocol": "tcp"}],
    "environment": [
      {"name": "NODE_ENV", "value": "production"},
      {"name": "PORT", "value": "3000"},
      {"name": "HOSTNAME", "value": "0.0.0.0"},
    ],
    "secrets": [{"name": n.rsplit("/", 1)[-1], "valueFrom": arn(n)} for n in sorted(names)],
    "healthCheck": {
      "command": ["CMD-SHELL", "wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1"],
      "interval": 15, "timeout": 5, "retries": 4, "startPeriod": 40,
    },
    "logConfiguration": {"logDriver": "awslogs", "options": {
      "awslogs-group": "${PROD_LOG_GROUP}", "awslogs-region": region, "awslogs-stream-prefix": "web"}},
  }],
}, indent=2))
PY
