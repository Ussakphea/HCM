import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from './decorators/require-permission.decorator';
import { AssignRoleDto } from './dto/assign-role.dto';
import { PERMISSIONS } from './permissions.constants';
import { PermissionsGuard } from './guards/permissions.guard';
import { RbacService } from './rbac.service';

@ApiTags('rbac')
@Controller('rbac')
export class RbacController {
  constructor(private readonly rbac: RbacService) {}

  /** Role/permission catalog is not sensitive — any authenticated user can read it. */
  @Get('roles')
  listRoles() {
    return this.rbac.listRoles();
  }

  @Get('permissions')
  listPermissions() {
    return this.rbac.listPermissions();
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.RBAC_READ)
  @Get('role-assignments')
  listAssignments(@Query('entityId') entityId: string) {
    return this.rbac.listAssignmentsForEntity(entityId);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.RBAC_WRITE)
  @Post('role-assignments')
  assignRole(
    @Body() dto: AssignRoleDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.rbac.assignRole(user.id, dto.userId, dto.roleId, dto.entityId);
  }
}
