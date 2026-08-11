import { SetMetadata } from '@nestjs/common';
import { PermissionKey } from '../permissions.constants';

export const PERMISSION_KEY = 'requiredPermission';

/**
 * Gates a route behind a permission, checked within whichever legal entity
 * the request targets (see PermissionsGuard for how that entity is resolved).
 * Self-service routes (an employee reading/acting on their own record) don't
 * use this — they check `req.user` against the resource's owner instead.
 */
export const RequirePermission = (permission: PermissionKey) =>
  SetMetadata(PERMISSION_KEY, permission);
