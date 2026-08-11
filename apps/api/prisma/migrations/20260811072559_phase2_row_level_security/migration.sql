-- Row-level security for the Phase 2 entity-scoped tables — same pattern as
-- the entity_row_level_security migration from Phase 1: the application sets
-- app.current_entity_id via set_config() per request-scoped transaction, and
-- these policies are the defense-in-depth layer underneath the entity_id
-- filter every service is still required to apply explicitly.
--
-- leave_balances is intentionally NOT included here: it has no entity_id
-- column of its own, it inherits its scoping from Employee via a foreign
-- key join, same reasoning as workflow_step_definitions/workflow_approvals
-- in Phase 1.

ALTER TABLE "leave_types" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "leave_types" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "leave_types"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "leave_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "leave_policies" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "leave_policies"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "attendance_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attendance_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "attendance_records"
  USING (entity_id::text = current_setting('app.current_entity_id', true));

ALTER TABLE "overtime_claims" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "overtime_claims" FORCE ROW LEVEL SECURITY;
CREATE POLICY entity_isolation ON "overtime_claims"
  USING (entity_id::text = current_setting('app.current_entity_id', true));
