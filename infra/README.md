# Deploying My Miracle Pay

MMP lives in the etabets AWS account (ap-south-1) but owns its own resources, all
named `mmp-*`. It borrows from etabets, by name:

| What | Dev | Prod |
| --- | --- | --- |
| Compute | etabets' dev box (EC2 `etabets-dev-box`), own compose project `mmp-dev` in `/opt/mmp` | own ECS Fargate cluster `mmp-prod` in `etabets-prod-vpc` private subnets |
| Routing | etabets' Caddy on the box, via the shared `box-edge` Docker network | `etabets-prod-alb`: own cert (SNI) + host rule, priority 30 |
| Database | own Postgres 18 container on the box | `etabets-prod-db` RDS: own database `mymiraclepay`, own user `mmp_app` |
| Settings | SSM `/mmp-dev/app/*` | SSM `/mmp-prod/app/*` (each one becomes an ECS secret) |
| Logs | CloudWatch `/dev-box/mmp-dev` | CloudWatch `/ecs/mmp-prod` |
| Image | ECR `mymiraclepay:dev-<sha>` | ECR `mymiraclepay:prod-<sha>` |

```
infra/
  aws/
    config.sh             shared names + helpers (sourced)
    iam.sh                ECR repo + GitHub OIDC deploy role
    dev-box.sh            dev: setup / deploy / run / logs / shell
    prod.sh               prod: network, SG, roles, DB, cert, ALB rule, service
    render-task-def.sh    prints the ECS task definition for an image
  dev-box/                copied to /opt/mmp on the box
    docker-compose.yml    postgres + web
    mmp.caddy             dev.mymiraclepay.com → mmp-web:3000
    box.sh                sync-env / deploy / migrate / backup / status
.github/
  workflows/deploy-dev.yml    push to `dev`  → build, push, deploy on the box
  workflows/deploy-prod.yml   push to `main` → build, push, migrate, roll ECS
  scripts/ecs-deploy.sh
Dockerfile                    standalone Next build + migrator
```

Run the scripts from Git Bash. They need the AWS CLI, python 3 and, for `gh secret`,
the GitHub CLI. Every script is idempotent: rerun it after any change.

## First bring-up

1. **CI access** (once):
   ```bash
   bash infra/aws/iam.sh
   ```
   Then run the two `gh secret set` lines it prints (`AWS_DEPLOY_ROLE_ARN`, `AWS_REGION`).

2. **Branches.** The workflows deploy from `dev` and `main`. Create both on GitHub.

3. **Dev settings.** Write a dev env file outside the repo (start from `.env.example`;
   leave `DATABASE_URL` out, compose sets it). Then:
   ```bash
   bash infra/aws/dev-box.sh setup ~/mmp-dev.env
   ```
   This pushes SSM `/mmp-dev/*`, makes the backup bucket and log group, and gives the
   box's role an `mmp-access` policy.

4. **Etabets' Caddy.** Merge etabets' `feat/dev-box-shared-edge` branch and deploy
   etabets dev once. It makes Caddy join `box-edge` and import `/opt/box-sites/*.caddy`.
   Until then MMP deploys fine, but `dev.mymiraclepay.com` doesn't route.

5. **Dev DNS.** `A dev.mymiraclepay.com → 3.7.47.248` (the box's Elastic IP, DNS only).

6. **Dev deploy.** Start the box if it is stopped (etabets repo:
   `python infra/aws/dev-box.py start`), then push to `dev` or run *Deploy Dev*.

7. **Prod.** Write a prod env file (again no `DATABASE_URL`; the script creates the
   database and user on RDS and stores the URL). Then:
   ```bash
   bash infra/aws/prod.sh ~/mmp-prod.env
   ```
   - First run requests the ACM certificate and prints its validation CNAMEs. Add
     them at your DNS host, wait for *Issued*, and rerun.
   - Once the cert is issued it attaches it to the ALB and adds the host rule.
   - Run *Deploy Prod* (push to `main`) to register the first task definition and
     run migrations, then rerun `prod.sh` to create the ECS service.

8. **Prod DNS.** `mymiraclepay.com` and `www` → the ALB
   (`etabets-prod-alb-128955109.ap-south-1.elb.amazonaws.com`). Use an ALIAS/flattened
   CNAME at the apex.

9. **Outside services.**
   - ZReload: whitelist the prod NAT IP `13.206.58.218` (and `3.7.47.248` for dev,
     or keep `ZRELOAD_MOCK=true` there).
   - Payments.lk: webhook `https://mymiraclepay.com/api/webhooks/payments-lk`,
     events `payment.succeeded` and `payment.failed`.
   - Etabets API: `MMP_BASE_URL=https://mymiraclepay.com`, and `MMP_API_SECRET` equal
     to MMP's `ETABETS_API_SECRET`. MMP's `ETABETS_NOTIFY_URL` points at etabets'
     `/mmp/notify`.

## Day to day

- Change a setting: edit the env file, rerun `dev-box.sh setup` or `prod.sh`, then
  redeploy (dev: `bash infra/aws/dev-box.sh run deploy --image <current image>`;
  prod: rerun *Deploy Prod*).
- Dev status / migrate / backup: `bash infra/aws/dev-box.sh run status|migrate|backup`.
- Dev logs: `bash infra/aws/dev-box.sh logs web`. Prod logs:
  `aws logs tail /ecs/mmp-prod --follow`.
- Health: `GET /api/health` returns 200 when the database answers.
