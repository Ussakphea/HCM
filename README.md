# HCM Platform

Core HR, Employee Self-Service (ESS), Mobile (Flutter), and the API connecting them — one
internal, multi-company HR system. Built by a single product owner directing Claude Code as
orchestrator, with specialist agent personas in `.claude/agents/` doing the implementation work
per GitHub Issue/PR.

See the [architecture blueprint](https://claude.ai/code/artifact/fa476ad2-446d-4507-a6cf-27bdc508985a)
for the full reasoning, module design, and roadmap behind this structure.

## Layout

```
apps/
  api/        NestJS + TypeScript — the only path to data; every other app is a client of this
  core-hr/    Next.js — admin console (localhost:3001)
  ess/        Next.js — employee self-service portal (localhost:3002)
  mobile/     Flutter — iOS + Android (partially scaffolded, see apps/mobile/README.md)
packages/
  design-system/  Shared tokens consumed by core-hr and ess
e2e/          Playwright — cross-app E2E suite, gates merges to main in CI
infra/terraform/  AWS infrastructure as code (not yet applied — see infra/terraform/README.md)
.github/workflows/  CI: lint/build/test per workspace, Postgres-backed RLS check, Playwright gate
.claude/agents/     Specialist agent personas Claude Code invokes per task
```

Ports: API `3000`, Core HR `3001`, ESS `3002` — chosen to avoid the Next.js/Nest default-3000
collision when running the whole stack locally at once.

## Status: Phase 1 — Core platform

The shared foundation every later module builds on is live and has been exercised end-to-end
against a real Postgres database, not just unit-tested against mocks:

- **Multi-entity org model** — `LegalEntity` (the payroll/statutory boundary) decoupled from
  `OrgUnit` (the reporting tree) and `Position` (headcount control), all scoped by `entity_id`.
- **Employee Master** — creating an employee provisions their login `User` in the same
  transaction; nothing in ESS or mobile is a separate implementation of this data.
- **RBAC** — roles are global definitions, `RoleAssignment` scopes a role to one entity. Every
  permission check queries the database fresh (no stale JWT-embedded permissions), and creating a
  new legal entity auto-grants its creator `hr-admin` in that entity — otherwise a brand-new
  entity would be immediately unmanageable by anyone.
- **Generic Workflow & Approval Engine** — `WorkflowDefinition`/`WorkflowStepDefinition` configure
  an approval chain (requester's manager, or a named role) per entity per request type;
  `WorkflowRequest` is the state machine (`SUBMITTED → IN_APPROVAL → APPROVED/REJECTED`). Leave,
  Overtime, Travel, Expense, and Profile-Change requests all route through this one engine —
  Phase 2+ modules configure it, they don't reimplement it.
- **Row-level security** — `entity_id`-scoped tables carry a Postgres RLS policy as a
  defense-in-depth layer under the application-level scoping. Verified for real in CI against a
  `postgres:16` service container (`apps/api/prisma/verify-rls.ts`) — see
  `apps/api/prisma/README.md` for why this can't be verified against the local dev database.
- **Auth** — self-contained JWT (not Keycloak yet — see the blueprint's reasoning). No open
  self-registration; accounts are provisioned by creating an Employee.
- **OpenAPI docs** — `GET /api/docs` once the API is running.

Verified by hand end-to-end in a real browser against a real database: an admin logs into Core HR,
creates a legal entity, creates a department, creates an employee, that employee logs into ESS and
sees their own profile — the exact Phase 1 Definition of Done from the blueprint. A leave request
was also submitted, routed through the workflow engine, and approved by an HR Admin, with the
audit trail correctly recording both the submission and the approval.

### What's still a stub

| Area | Status |
|---|---|
| Mobile | Login + my-profile screens written (`apps/mobile/lib/`), unverified — no Flutter SDK in this environment. CI will run `flutter analyze`/`test` for real once pushed. |
| Terraform | Written, not applied — see `infra/terraform/README.md`. No AWS credentials/CLI here. |
| Keycloak/SSO | Deferred until real infra (ECS/RDS) exists; JWT auth is a deliberate placeholder, not a gap. |
| Payroll, Leave, Recruitment, etc. | Phase 2+ — they configure the workflow engine and read the Employee Master, they don't add new master data. |

## Local development

Requires Node ≥ 20. This project uses Prisma's managed local Postgres for development — no Docker
needed locally (see `apps/api/prisma/README.md` for setup and its one real gotcha).

```bash
npm install                          # installs all workspaces

# One-time local database setup — see apps/api/prisma/README.md for the full sequence
cd apps/api
npx prisma dev -d --name hcm-dev     # starts a local Postgres-compatible server
# create a dedicated database (not the default `template1`!), point .env's DATABASE_URL at it
npx prisma migrate dev
npx tsx prisma/seed.ts               # creates a dev legal entity + an admin login

npm run start:dev --workspace=api    # http://localhost:3000/api/v1, docs at /api/docs
npm run dev --workspace=core-hr      # http://localhost:3001
npm run dev --workspace=ess          # http://localhost:3002
```

Other workspace-wide commands:

```bash
npm run build         # builds every workspace that defines a build script
npm run lint           # lints every workspace that defines a lint script
npm run test --workspace=api   # Jest unit tests (mocked Prisma — no DB needed)
npm run e2e             # Playwright suite (needs core-hr running — see e2e/playwright.config.ts)
```

Mobile is not part of the npm workspace — see `apps/mobile/README.md` once the Flutter SDK is
available.

## Infra

`infra/terraform/` is written for AWS (VPC, ECR, S3, RDS Postgres) but has never been applied —
see `infra/terraform/README.md` for the bootstrap sequence and why nothing here should be `apply`'d
without you present and reviewing the plan.
