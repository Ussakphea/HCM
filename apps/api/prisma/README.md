# Database — Prisma schema & migrations

`schema.prisma` is the Phase 1 domain model: Org/Entity, Employee Master, RBAC, the generic
Workflow & Approval Engine, and the audit trail. See the root
[architecture blueprint](https://claude.ai/code/artifact/fa476ad2-446d-4507-a6cf-27bdc508985a) for
why these five are one bounded context group and everything else builds on top.

## Local development database

This project has no Docker available in its primary dev sandbox, so local development uses
Prisma's own managed local Postgres instead of a container:

```bash
npx prisma dev -d --name hcm-dev   # starts a local Postgres-compatible server in the background
```

Copy the `TCP` connection string it prints into `DATABASE_URL` in `.env` — **create a dedicated
database first** (`CREATE DATABASE hcm_dev TEMPLATE template0;`), don't run migrations directly
against the default `template1` database. `template1` is Postgres's own template: anything created
in it gets inherited by every database Postgres creates afterward, including Prisma's shadow
database used by `migrate dev`, which causes `type already exists` / `P3006` errors the moment you
try to add a second migration. This bit us once already — see the git history on this file if you
want the full failure mode.

### Known limitation: RLS is not verifiable against `prisma dev`

`prisma dev`'s local server is Postgres compiled to WebAssembly (`wasm32-unknown-linux-gnu`), a
convenience engine for local development. It does **not** enforce authentication — any
username/password in the connection string resolves to the same internal superuser — which means
Row Level Security (see the `entity_row_level_security` migration) cannot be verified locally,
because Postgres superusers always bypass RLS regardless of policy, and there's no way to connect
as a genuine non-superuser role against this engine.

This is a local-tooling limitation, not a schema problem — the migration SQL is standard Postgres
DDL and applies identically to RDS. Real verification happens in two places:

1. **CI** — `.github/workflows/ci.yml` runs the `api` job against a real `postgres:16` service
   container, where RLS is fully enforced. That's where an RLS regression would actually be
   caught — via `prisma/verify-rls.ts`, which creates a genuine non-superuser role and asserts
   cross-entity rows are invisible. **Running `verify-rls.ts` locally against `prisma dev` is
   expected to report both assertions as FAIL** — that's the auth-bypass limitation above, not a
   real regression. Don't "fix" it locally; trust the CI run.
2. **RDS** — the app's runtime database role in `infra/terraform/rds.tf` must be a dedicated
   non-superuser application role, never the RDS master user, or RLS silently does nothing there
   either.

## Migrations

- `npx prisma migrate dev` — local iteration only; needs the shadow database, which is why the
  dedicated-database setup above matters.
- `npx prisma migrate deploy` — what CI and production actually run; applies pending migration
  files directly, no shadow database involved. Use this (not `migrate dev`) if you ever need to
  hand-author a migration's SQL yourself, as we did for RLS — it sidesteps shadow-db diffing
  entirely.

## Seed data

Not added yet — first real seed script (a default legal entity + an HR Admin user) lands with the
Core HR "create an entity" flow in this same phase.
