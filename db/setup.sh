#!/usr/bin/env bash
# One-off database setup after the first deploy: creates the tables, then a raid_app role that
# the Lambda's IAM role can log in as. Needs psql and admin rights on the DSQL cluster.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .deploy.env; set +a

output() {
  aws cloudformation describe-stacks --region "$AWS_REGION" --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
ENDPOINT=$(output DsqlEndpoint)
ROLE_ARN=$(output LambdaRoleArn)

export PGPASSWORD=$(aws dsql generate-db-connect-admin-auth-token --hostname "$ENDPOINT" --region "$AWS_REGION")
export PGSSLMODE=require
PSQL=(psql "host=$ENDPOINT user=admin dbname=postgres" -v ON_ERROR_STOP=1)

echo "==> Creating tables"
"${PSQL[@]}" -f db/schema.sql

echo "==> Creating raid_app role for $ROLE_ARN"
sed "s#arn:aws:iam::123456789012:role/REPLACE-WITH-LambdaRoleArn#$ROLE_ARN#" db/grant-app-role.sql | "${PSQL[@]}"

echo "Database ready."
