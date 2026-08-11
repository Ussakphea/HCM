import { Controller, ForbiddenException, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { AuditService } from './audit.service';

@ApiTags('audit')
@Controller('audit')
export class AuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Audit records aren't scoped to a single legal entity the way Employee or
   * OrgUnit rows are — the record being audited might belong to any entity
   * the reader has access to. So this checks "does the user hold audit:read
   * in at least one entity" directly, instead of routing through
   * PermissionsGuard's single-entityId convention.
   */
  @Get()
  async find(
    @Query('entityType') entityType: string,
    @Query('recordId') recordId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const grant = await this.prisma.roleAssignment.findFirst({
      where: {
        userId: user.id,
        role: {
          permissions: {
            some: { permission: { key: PERMISSIONS.AUDIT_READ } },
          },
        },
      },
    });
    if (!grant) {
      throw new ForbiddenException(
        `Missing permission "${PERMISSIONS.AUDIT_READ}"`,
      );
    }

    return this.audit.findForEntity(entityType, recordId);
  }
}
