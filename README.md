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
  core-hr/    Next.js — admin console
  ess/        Next.js — employee self-service portal
  mobile/     Flutter — iOS + Android (partially scaffolded, see apps/mobile/README.md)
packages/
  design-system/  Shared tokens/components consumed by core-hr and ess
e2e/          Playwright — cross-app E2E suite, gates merges to main in CI
infra/terraform/  AWS infrastructure as code (not yet applied — see infra/terraform/README.md)
.github/workflows/  CI: lint/build/test per workspace, Playwright gate, terraform validate
.claude/agents/     Specialist agent personas Claude Code invokes per task
```

## Status: Phase 0 — Foundations

What exists right now is scaffolding, not product functionality: empty NestJS/Next.js apps, a
Terraform plan that hasn't been applied, and a CI pipeline that runs against that scaffolding.
Phase 1 (Org/Entity model, Employee Master, the shared Workflow & Approval Engine, RBAC) is next.

### What's real vs. what's blocked on your action

| Done | Needs you |
|---|---|
| Monorepo structure, npm workspaces | Create the GitHub repo and push (no `gh` CLI in this environment — see below) |
| `apps/api`, `apps/core-hr`, `apps/ess` scaffolded and building | Install Flutter SDK, then run `flutter create .` in `apps/mobile` (see its README) |
| Terraform written for VPC/ECR/S3/RDS | Install Terraform + AWS CLI, configure credentials, review the plan before `apply` — see `infra/terraform/README.md` |
| CI workflow (`.github/workflows/ci.yml`) | Nothing — it'll run automatically once this is pushed to GitHub |
| 3 standing agent personas (backend, frontend, QA) | Nothing yet — on-demand personas (mobile, DevOps, security, DB, HR functional, UX) get written as Phase 1 needs them, not all upfront |

### Getting a GitHub remote attached

This environment doesn't have the `gh` CLI installed or authenticated, so the repo hasn't been
pushed anywhere yet. Two ways to finish this:

```bash
# Option A — install and auth gh yourself, then:
gh repo create <org-or-user>/hcm-platform --private --source=. --remote=origin
git push -u origin main

# Option B — create an empty repo at github.com/new (no README/license/gitignore),
# then give Claude Code the resulting URL to add as a remote and push.
```

## Local development

```bash
npm install          # installs all workspaces
npm run build         # builds every workspace that defines a build script
npm run lint           # lints every workspace that defines a lint script
npm run e2e            # runs the Playwright suite (needs core-hr running — see e2e/playwright.config.ts)
```

Mobile is not part of the npm workspace — see `apps/mobile/README.md` once the Flutter SDK is
available.
