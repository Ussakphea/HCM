-- Row-level security for multi-company isolation.
--
-- The application sets `app.current_entity_id` via `SELECT set_config(...)` at the
-- start of every request-scoped transaction (see PrismaService.forEntity in
-- src/prisma/prisma.service.ts). These policies are a defense-in-depth layer
-- underneath the entity_id scoping every service is required to apply in its
-- queries — not a replacement for it. If a query forgets to scope by entity,
-- this is what stops it from silently reading or writing another company's rows.
--
-- FORCE ROW LEVEL SECURITY applies the policy even to the table owner, so a
-- misconfigured connection fails closed (matches no rows) instead of failing
-- open. Note: a Postgres *superuser* still bypasses RLS regardless — production
-- must connect as a non-superuser application role, not the RDS master user
-- (tracked as a Phase 6 hardening item, not blocking Phase 1).

ALTER TABLE "org_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "org_units" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "org_units"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "positions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "positions" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "positions"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "employees" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "employees" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "employees"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "role_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "role_assignments"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "workflow_definitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_definitions" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "workflow_definitions"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "workflow_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "workflow_requests"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

-- legal_entities, users, roles/permissions/role_permissions, workflow_step_definitions,
-- workflow_approvals, and audit_logs are intentionally NOT entity-scoped here:
-- legal_entities is the scoping key itself; users/roles/permissions are global
-- definitions; workflow_step_definitions and workflow_approvals inherit their
-- scoping from the parent row via a normal foreign-key join; audit_logs is an
-- append-only global log queried by admins across entities.
