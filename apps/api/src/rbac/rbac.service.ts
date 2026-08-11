import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PermissionKey } from './permissions.constants';

@Injectable()
export class RbacService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * For the handful of actions that aren't scoped to a single legal entity
   * (creating a new entity in the first place, reading cross-entity audit
   * logs) — true if the user holds `permission` in at least one entity.
   */
  async hasPermissionInAnyEntity(
    userId: string,
    permission: PermissionKey,
  ): Promise<boolean> {
    const grant = await this.prisma.roleAssignment.findFirst({
      where: {
        userId,
        role: { permissions: { some: { permission: { key: permission } } } },
      },
    });
    return grant !== null;
  }

  listRoles() {
    return this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } } },
    });
  }

  listPermissions() {
    return this.prisma.permission.findMany();
  }

  listAssignmentsForEntity(entityId: string) {
    return this.prisma.roleAssignment.findMany({
      where: { entityId },
      include: { role: true, user: { select: { id: true, email: true } } },
    });
  }

  async assignRole(
    actorUserId: string,
    userId: string,
    roleId: string,
    entityId: string,
  ) {
    const assignment = await this.prisma.roleAssignment.upsert({
      where: { userId_roleId_entityId: { userId, roleId, entityId } },
      update: {},
      create: { userId, roleId, entityId },
      include: { role: true },
    });

    await this.audit.log({
      actorUserId,
      entityType: 'RoleAssignment',
      entityId: assignment.id,
      action: 'CREATE',
      after: { userId, roleId, entityId },
    });

    return assignment;
  }
}
