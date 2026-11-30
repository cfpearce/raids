#!/usr/bin/env bash
# Builds and deploys the whole app: Lambda, CloudFormation stack, then the UI.
#
# Needs: AWS CLI v2, SAM CLI, cargo-lambda (pip install cargo-lambda, or brew), Node 20+.
# Settings come from .deploy.env (created on first run, keep it out of git).
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .deploy.env ]]; then
  cat > .deploy.env <<EOF
STACK_NAME=raid-log
AWS_REGION=eu-west-2
ENTRA_TENANT_ID=
ENTRA_CLIENT_ID=
JIRA_BASE_URL=
ORIGIN_SECRET=$(openssl rand -hex 32)
EOF
  echo "Created .deploy.env. Fill in the Entra IDs, then run this again."
  exit 1
fi
set -a; source .deploy.env; set +a
: "${ENTRA_TENANT_ID:?set ENTRA_TENANT_ID in .deploy.env}"
: "${ENTRA_CLIENT_ID:?set ENTRA_CLIENT_ID in .deploy.env}"

echo "==> Building API for Lambda (arm64)"
(cd api && cargo lambda build --release --arm64)

echo "==> Deploying stack $STACK_NAME to $AWS_REGION"
sam deploy \
  --template-file infra/template.yaml \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-fail-on-empty-changeset \
  --parameter-overrides \
    EntraTenantId="$ENTRA_TENANT_ID" \
    EntraClientId="$ENTRA_CLIENT_ID" \
    OriginSecret="$ORIGIN_SECRET"

output() {
  aws cloudformation describe-stacks --region "$AWS_REGION" --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
BUCKET=$(output WebBucketName)
DIST=$(output DistributionId)
SITE=$(output SiteUrl)

echo "==> Building UI"
(
  cd web
  npm ci
  VITE_ENTRA_TENANT_ID="$ENTRA_TENANT_ID" \
  VITE_ENTRA_CLIENT_ID="$ENTRA_CLIENT_ID" \
  VITE_JIRA_BASE_URL="$JIRA_BASE_URL" \
    npm run build
)

echo "==> Uploading UI to s3://$BUCKET"
# Hashed assets can be cached forever. HTML must always be fresh, and the MSAL redirect
# bridge page must never be cached at all.
aws s3 sync web/dist/assets "s3://$BUCKET/assets" --delete \
  --cache-control "public, max-age=31536000, immutable"
aws s3 cp web/dist/index.html "s3://$BUCKET/index.html" --cache-control "no-cache"
aws s3 cp web/dist/redirect.html "s3://$BUCKET/redirect.html" --cache-control "no-store"
aws cloudfront create-invalidation --distribution-id "$DIST" --paths /index.html /redirect.html >/dev/null

echo
echo "Done: $SITE"
echo "Lambda role (for db/setup.sh, first deploy only): $(output LambdaRoleArn)"
