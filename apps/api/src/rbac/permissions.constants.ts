/**
 * The full set of permission keys Phase 1 modules check against. Add to this
 * list as new modules land — it's also what prisma/seed.ts uses to bootstrap
 * the `permissions` table and the default `hr-admin` role, so the two never
 * drift apart.
 */
export const PERMISSIONS = {
  ORG_READ: 'org:read',
  ORG_WRITE: 'org:write',
  EMPLOYEE_READ: 'employee:read',
  EMPLOYEE_WRITE: 'employee:write',
  RBAC_READ: 'rbac:read',
  RBAC_WRITE: 'rbac:write',
  WORKFLOW_APPROVE: 'workflow:approve',
  WORKFLOW_ADMIN: 'workflow:admin', // manage workflow definitions/steps
  AUDIT_READ: 'audit:read',
  LEAVE_ADMIN: 'leave:admin', // manage leave types/policies/balances
  ATTENDANCE_READ: 'attendance:read',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionKey[] = Object.values(PERMISSIONS);
