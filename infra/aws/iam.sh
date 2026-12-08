#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Shared by dev and prod: the ECR repository and the GitHub Actions deploy role
# for the Mymiraclepay GitHub repo (GITHUB_REPO in config.sh). Idempotent.
#
#   ./iam.sh
#
# Prints the role ARN to store as the repository secret AWS_DEPLOY_ROLE_ARN.
# ─────────────────────────────────────────────────────────────────────────────
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/config.sh"

log "account $ACCOUNT_ID, region $AWS_REGION"

# ── ECR ──────────────────────────────────────────────────────────────────────
if aws ecr describe-repositories --repository-names "$ECR_REPO" >/dev/null 2>&1; then
  skip "ECR $ECR_REPO"
else
  aws ecr create-repository --repository-name "$ECR_REPO" \
    --image-scanning-configuration scanOnPush=true >/dev/null
  ok "ECR $ECR_REPO"
fi
# Keep the newest 30 images per environment tag prefix.
POLICY=$(tmpfile)
cat > "$POLICY" <<'JSON'
{"rules":[
 {"rulePriority":1,"description":"dev: keep 30","selection":{"tagStatus":"tagged","tagPrefixList":["dev-"],"countType":"imageCountMoreThan","countNumber":30},"action":{"type":"expire"}},
 {"rulePriority":2,"description":"prod: keep 30","selection":{"tagStatus":"tagged","tagPrefixList":["prod-"],"countType":"imageCountMoreThan","countNumber":30},"action":{"type":"expire"}},
 {"rulePriority":3,"description":"untagged: 7 days","selection":{"tagStatus":"untagged","countType":"sinceImagePushed","countUnit":"days","countNumber":7},"action":{"type":"expire"}}
]}
JSON
aws ecr put-lifecycle-policy --repository-name "$ECR_REPO" --lifecycle-policy-text "file://$(winpath "$POLICY")" >/dev/null
ok "ECR lifecycle policy"

# ── GitHub OIDC provider (etabets already created it; reuse) ─────────────────
OIDC_ARN="arn:aws:iam::${ACCOUNT_ID}:oidc-provider/token.actions.githubusercontent.com"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" >/dev/null 2>&1; then
  skip "GitHub OIDC provider"
else
  aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com \
    --client-id-list sts.amazonaws.com >/dev/null
  ok "GitHub OIDC provider"
fi

# ── CI deploy role ───────────────────────────────────────────────────────────
# Newer repos sign tokens with an immutable subject ("repo:owner@id/name@id:...")
# instead of "repo:owner/name:...". Trust both; GitHub says which via this API.
SUBS="\"repo:${GITHUB_REPO}:*\""
SUB_PREFIX=$(gh api "repos/${GITHUB_REPO}/actions/oidc/customization/sub" --jq .sub_claim_prefix 2>/dev/null || true)
[ -n "$SUB_PREFIX" ] && [ "$SUB_PREFIX" != "repo:${GITHUB_REPO}" ] && SUBS="$SUBS,\"${SUB_PREFIX}:*\""
TRUST=$(tmpfile)
cat > "$TRUST" <<JSON
{"Version":"2012-10-17","Statement":[{"Effect":"Allow",
 "Principal":{"Federated":"$OIDC_ARN"},
 "Action":"sts:AssumeRoleWithWebIdentity",
 "Condition":{"StringEquals":{"token.actions.githubusercontent.com:aud":"sts.amazonaws.com"},
              "StringLike":{"token.actions.githubusercontent.com:sub":[${SUBS}]}}}]}
JSON
if aws iam get-role --role-name "$CI_ROLE" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$CI_ROLE" --policy-document "file://$(winpath "$TRUST")"
  skip "role $CI_ROLE (trust policy refreshed)"
else
  aws iam create-role --role-name "$CI_ROLE" --assume-role-policy-document "file://$(winpath "$TRUST")" \
    --description "GitHub Actions deploys for ${GITHUB_REPO}" >/dev/null
  ok "role $CI_ROLE"
fi

PERMS=$(tmpfile)
cat > "$PERMS" <<JSON
{"Version":"2012-10-17","Statement":[
 {"Sid":"EcrLogin","Effect":"Allow","Action":"ecr:GetAuthorizationToken","Resource":"*"},
 {"Sid":"EcrPush","Effect":"Allow","Action":["ecr:BatchCheckLayerAvailability","ecr:BatchGetImage","ecr:CompleteLayerUpload","ecr:GetDownloadUrlForLayer","ecr:InitiateLayerUpload","ecr:PutImage","ecr:UploadLayerPart","ecr:DescribeImages"],
  "Resource":"arn:aws:ecr:${AWS_REGION}:${ACCOUNT_ID}:repository/${ECR_REPO}"},
 {"Sid":"EcsTaskDefs","Effect":"Allow","Action":["ecs:RegisterTaskDefinition","ecs:DescribeTaskDefinition","ssm:DescribeParameters"],"Resource":"*"},
 {"Sid":"EcsRun","Effect":"Allow","Action":["ecs:RunTask"],"Resource":"arn:aws:ecs:${AWS_REGION}:${ACCOUNT_ID}:task-definition/${PROD_FAMILY}:*"},
 {"Sid":"EcsWatch","Effect":"Allow","Action":["ecs:DescribeTasks","ecs:ListTasks","ecs:DescribeServices","ecs:UpdateService"],"Resource":"*",
  "Condition":{"ArnEquals":{"ecs:cluster":"arn:aws:ecs:${AWS_REGION}:${ACCOUNT_ID}:cluster/${PROD_CLUSTER}"}}},
 {"Sid":"PassRoles","Effect":"Allow","Action":"iam:PassRole","Resource":["arn:aws:iam::${ACCOUNT_ID}:role/${PROD_EXEC_ROLE}","arn:aws:iam::${ACCOUNT_ID}:role/${PROD_TASK_ROLE}"]},
 {"Sid":"Logs","Effect":"Allow","Action":["logs:GetLogEvents","logs:FilterLogEvents"],"Resource":"arn:aws:logs:${AWS_REGION}:${ACCOUNT_ID}:log-group:${PROD_LOG_GROUP}:*"},
 {"Sid":"DevBoxFind","Effect":"Allow","Action":["ec2:DescribeInstances","ec2:DescribeVpcs","ec2:DescribeSubnets","ec2:DescribeSecurityGroups","ssm:GetCommandInvocation","ssm:ListCommandInvocations"],"Resource":"*"},
 {"Sid":"DevBoxRun","Effect":"Allow","Action":"ssm:SendCommand","Resource":"arn:aws:ec2:${AWS_REGION}:${ACCOUNT_ID}:instance/*",
  "Condition":{"StringEquals":{"ssm:resourceTag/Name":"${ETB_DEV_BOX}"}}},
 {"Sid":"DevBoxDoc","Effect":"Allow","Action":"ssm:SendCommand","Resource":"arn:aws:ssm:${AWS_REGION}::document/AWS-RunShellScript"}
]}
JSON
aws iam put-role-policy --role-name "$CI_ROLE" --policy-name deploy --policy-document "file://$(winpath "$PERMS")"
ok "role $CI_ROLE: deploy policy"

ROLE_ARN=$(aws iam get-role --role-name "$CI_ROLE" --query Role.Arn --output text)
save_state shared CI_ROLE_ARN "$ROLE_ARN"
echo
log "Set these GitHub repository secrets on ${GITHUB_REPO}:"
echo "  gh secret set AWS_DEPLOY_ROLE_ARN --repo ${GITHUB_REPO} --body \"$ROLE_ARN\""
echo "  gh secret set AWS_REGION          --repo ${GITHUB_REPO} --body \"$AWS_REGION\""
