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

## Status: Phase 2 — Time and leave

Phase 1's shared foundation (org/entity, Employee Master, RBAC, the generic Workflow & Approval
Engine, audit trail) is live — see git history / the blueprint for its details. Phase 2 builds
Leave, Attendance, and Overtime on top of it, and adds the one piece of engine plumbing they all
needed: an event hook so approving a request can trigger a domain-specific side effect (debiting a
leave balance, creating an overtime claim) without the workflow engine importing Leave or Overtime
at all.

- **Leave** — `LeaveType`/`LeavePolicy` (data, not code) define entitlements; `LeaveBalance` tracks
  opening/used days per employee per year. Submitting checks both the balance *and* what's already
  reserved by the employee's other pending requests (a request that's merely submitted doesn't
  touch `usedDays`, so without this a second overlapping request could look affordable in
  isolation and overdraw the balance once both got approved). Approval debits the balance via an
  `@OnEvent(workflow.request.approved)` listener — the workflow engine has no idea Leave exists.
- **Attendance** — self-service clock-in/out, exception-classified (`ON_TIME`/`LATE`) against a
  flat expected-start-time constant; per-entity shift schedules are a real feature for later, not
  guessed here.
- **Overtime** — requests route through the same workflow engine as Leave (`requestType:
  OVERTIME`); approval creates an `OvertimeClaim`, the payroll-input-shaped record a future
  Payroll module will read.
- **Pending-approvals inbox** (`GET /workflow/requests/pending`) — a Phase 1 gap: there was no way
  for an approver to discover what needed their decision without already knowing a request's id.
  Core HR's new Approvals page is the first thing that actually needed this.

Verified end-to-end in real browsers against a real database, cross-app: an employee submits a
leave request in ESS → it appears in Core HR's Approvals inbox → an HR Admin approves it there →
the employee's balance in ESS updates to reflect the debit. The same flow is now a Playwright
regression test (`e2e/tests/leave-request-lifecycle.spec.ts`) that CI runs against a real
`postgres:16` service container with the full API + Core HR + ESS stack booted, not mocks.

One real bug found by testing, not code review: a brand-new legal entity had no role assignments
at all, so its own creator couldn't manage it — fixed by auto-granting the creator `hr-admin` on
creation (Phase 1). Same category this phase: submitting two overlapping leave requests could each
look individually affordable and together overdraw the balance — fixed by reserving pending
requests' days against availability at submit time, not just approved ones.

### What's still a stub

| Area | Status |
|---|---|
| Mobile | Login + my-profile screens written (`apps/mobile/lib/`), unverified — no Flutter SDK in this environment. Leave/Attendance/Overtime screens haven't been added to mobile yet. CI runs `flutter analyze`/`test` for real. |
| Terraform | Written, not applied — see `infra/terraform/README.md`. No AWS credentials/CLI here. |
| Keycloak/SSO | Deferred until real infra (ECS/RDS) exists; JWT auth is a deliberate placeholder, not a gap. |
| Attendance schedules | Flat 9am/15-min-grace constant, not per-entity configuration. |
| Payroll, Recruitment, Performance, etc. | Phase 3+ — they read the Employee Master and (Payroll) `OvertimeClaim`, they don't add new approval logic. |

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
npm run e2e             # Playwright suite — smoke.spec.ts only needs core-hr running;
                         # leave-request-lifecycle.spec.ts needs the API (with a seeded DEV
                         # entity + admin), core-hr, AND ess all running against the same DB
```

Mobile is not part of the npm workspace — see `apps/mobile/README.md` once the Flutter SDK is
available.

## Infra

`infra/terraform/` is written for AWS (VPC, ECR, S3, RDS Postgres) but has never been applied —
see `infra/terraform/README.md` for the bootstrap sequence and why nothing here should be `apply`'d
without you present and reviewing the plan.
