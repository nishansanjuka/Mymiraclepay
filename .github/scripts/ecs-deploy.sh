#!/usr/bin/env bash
# Rolls an ECS service onto a task definition and reports what really happened.
# The service has the deployment circuit breaker on, so a bad revision is rolled
# back instead of retried forever; a rolled-back service is "stable", so success
# is judged by which task definition is running at the end, not by the waiter.
#
# Usage: ecs-deploy.sh <cluster> <service> <task-definition arn>
set -euo pipefail
CLUSTER=${1:?cluster}; SERVICE=${2:?service}; TASK_DEF=${3:?task definition}

aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --task-definition "$TASK_DEF" \
  --deployment-configuration "deploymentCircuitBreaker={enable=true,rollback=true},minimumHealthyPercent=100,maximumPercent=200" \
  >/dev/null
echo "[deploy] $SERVICE → $TASK_DEF"

deadline=$(( $(date +%s) + 900 ))
while [ "$(date +%s)" -lt "$deadline" ]; do
  sleep 15
  read -r ROLLOUT PRIMARY RUNNING DESIRED <<<"$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
    --query 'services[0].deployments[?status==`PRIMARY`] | [0].[rolloutState,taskDefinition,runningCount,desiredCount]' --output text)"
  echo "[deploy] rollout=$ROLLOUT running=$RUNNING/$DESIRED"
  if [ "$ROLLOUT" = COMPLETED ]; then
    if [ "$PRIMARY" = "$TASK_DEF" ]; then echo "[deploy] done"; exit 0; fi
    echo "[deploy] FAILED: rolled back to $PRIMARY"; break
  fi
  [ "$ROLLOUT" = FAILED ] && { echo "[deploy] FAILED: rollout failed"; break; }
done

echo "── recent service events ──"
aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].events[:10].[createdAt,message]' --output text || true
STOPPED=$(aws ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE" --desired-status STOPPED --query 'taskArns[0]' --output text)
if [ "$STOPPED" != None ]; then
  echo "── last stopped task ──"
  aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$STOPPED" \
    --query 'tasks[0].[stoppedReason,containers[0].exitCode,containers[0].reason]' --output text || true
fi
exit 1
