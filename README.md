# RAID log

A small tracker for Risks, Actions, Issues and Dependencies across a handful of projects.
Items sit in nested categories, and each category shows a roll-up: item count, open count,
overdue count, latest due date and worst status. Sign-in is through Entra ID.

```
Browser ──► CloudFront (Free flat-rate plan)
              ├── /*      ► S3            React UI (private bucket, OAC)
              └── /api/*  ► Lambda URL    Rust/axum API ──► Aurora DSQL
```

Expected cost at this scale: £0 to a few pence a month. Lambda and DSQL both have permanent
free allowances (DSQL: 100k DPUs and 1 GB a month), and the CloudFront Free plan covers the CDN,
TLS certificate and DDoS protection.

## Layout

```
api/                  Rust API (axum on Lambda; also runs locally with `cargo run`)
  src/routes.rs       all endpoints
  src/auth.rs         Entra token validation against the tenant's signing keys
  src/db.rs           DSQL IAM-token connection pool, OCC retry helper
  src/models.rs       types and validation
  src/tests.rs        end-to-end API tests against Postgres
db/                   schema, app role grant, one-off setup script
infra/template.yaml   SAM/CloudFormation: DSQL, Lambda, S3, CloudFront
web/                  React UI (Vite + TypeScript)
  src/App/            shell, routes, global styles, sign-in
  src/Project/        feature folders: Sidebar, Tree, ItemForm, ItemCreate, ItemDetails, CategoryDialog
  src/shared/         components, api (TanStack Query hooks), auth (MSAL), utils, constants
deploy.sh             build + deploy everything
```

The UI follows the structure of [oldboyxx/jira_clone](https://github.com/oldboyxx/jira_clone)
with current libraries: vanilla-extract for co-located typed styles (`Styles.css.ts` next to
each component, tokens and mixins in `shared/utils/styles.css.ts`), TanStack Query instead of
hand-written API hooks, React Hook Form + Zod instead of Formik, and React Router with item
create/edit as modal routes so every item has its own URL.

## Data model and defaults I picked

- **Kinds:** risk, action, issue, dependency
- **Status:** red, amber, green, closed. "Worst status" means red > amber > green > closed,
  counting open items first.
- **Due:** a date, or "week only", which is stored as that week's Monday and shown as
  "w/c 30 Nov 2026". A week-only item counts as overdue after the Sunday.
- **Latest due** on a category is the latest due date among its open items, including
  sub-categories.
- **Jira:** any number of keys per item (`ABC-123`). Set `JIRA_BASE_URL` to make them links.
- **Owner:** free text, defaulting to the person creating the item. Every item records who
  created and last updated it.
- **Edits** use optimistic locking. If two people edit the same item, the second save gets a
  "someone else changed this" message instead of overwriting.
- **Deletes:** a category or project must be empty before it can be deleted.
- **Access:** anyone in your tenant who can sign in can view and edit. To limit it to named
  people, see step 1.

## First-time setup

### 1. Entra app registration

One registration serves as both the UI and the API.

1. Entra admin centre → App registrations → New registration. Single tenant.
2. **Authentication → Add a platform → Single-page application.** Redirect URIs:
   - `http://localhost:5173/redirect.html` (local dev)
   - `https://<your CloudFront domain>/redirect.html` (add after the first deploy)
3. **Expose an API:** set the Application ID URI to `api://<client-id>`, then add a scope
   named `access` (who can consent: admins and users).
4. **Manifest:** set `api.requestedAccessTokenVersion` to `2`. The API only accepts v2 tokens.
5. Optional but recommended: Enterprise applications → this app → Properties →
   **Assignment required = Yes**, then assign the people or group who should have access.

Your tenant may require an admin to approve steps 3 to 5.

### 2. Deploy

Needs the AWS CLI v2, SAM CLI, Rust with [cargo-lambda](https://www.cargo-lambda.info/)
(`pip install cargo-lambda` brings Zig for the arm64 cross-build) and Node 20+.

```bash
./deploy.sh          # first run creates .deploy.env; fill in the Entra IDs
./deploy.sh          # builds and deploys; prints the site URL and Lambda role ARN
```

### 3. Database (once)

Needs `psql`.

```bash
./db/setup.sh        # creates the tables and the raid_app role the Lambda logs in as
```

### 4. CloudFront Free plan

CloudFormation creates the distribution on pay-as-you-go pricing. In the CloudFront console,
open the distribution and switch it to the **Free** flat-rate plan. That caps the bill at £0
however much traffic arrives.

Then add the CloudFront URL as a redirect URI in Entra (step 1.2) and sign in.

### Cost guard

Set an AWS Budget alert at £1–2 for the account. Nothing here should come close.

## Local development

```bash
# API: against a DSQL dev cluster (uses your AWS credentials)...
cd api
DSQL_ENDPOINT=<id>.dsql.eu-west-2.on.aws AWS_REGION=eu-west-2 DSQL_DB_USER=admin \
ENTRA_TENANT_ID=... ENTRA_API_CLIENT_ID=... cargo run

# ...or against a local Postgres (load db/schema.sql without the word ASYNC)
DATABASE_URL=postgres://localhost/raid ENTRA_TENANT_ID=... ENTRA_API_CLIENT_ID=... cargo run

# UI on http://localhost:5173, proxying /api to :3000
cd web
cp .env.example .env.local   # fill in the Entra IDs
npm install && npm run dev
```

Tests:

```bash
cd api
cargo test                                                     # unit tests
TEST_DATABASE_URL=postgres://localhost/raid_test cargo test    # plus full API tests
```

The API tests sign their own tokens with a throwaway key in `src/test_key.pem`. That key is
only compiled into test builds.

## Things to know

- **DSQL is Postgres-compatible but not identical.** There are no foreign keys, so the API checks
  that categories and items belong to their project. Secondary indexes use
  `CREATE INDEX ASYNC`, and each DDL statement runs in its own transaction. Clashing writes
  fail with SQLSTATE 40001 and the API retries them (`retry_occ!` in `db.rs`).
- **Lambda stays out of a VPC on purpose.** DSQL has a public endpoint with IAM auth, and a VPC
  would need a NAT gateway (around £25+ a month) for the Lambda to reach Entra's signing keys.
- **Direct calls to the function URL are refused.** CloudFront adds a secret header
  (`ORIGIN_SECRET` in `.deploy.env`), and the API rejects requests without it.
- **MSAL v5 routes every sign-in through `redirect.html`.** That page is a separate Vite entry,
  and deploy.sh uploads it with `Cache-Control: no-store` as MSAL requires.
