import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RbacService } from '../rbac/rbac.service';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { CreateLegalEntityDto } from './dto/create-legal-entity.dto';
import { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import { CreatePositionDto } from './dto/create-position.dto';

@Injectable()
export class OrgService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rbac: RbacService,
  ) {}

  /**
   * Onboarding a new legal entity isn't scoped to an entity that doesn't
   * exist yet, so this checks for org:write in ANY entity rather than going
   * through PermissionsGuard's single-entityId convention (same reasoning
   * as AuditController).
   */
  async createLegalEntity(actorUserId: string, dto: CreateLegalEntityDto) {
    const allowed = await this.rbac.hasPermissionInAnyEntity(
      actorUserId,
      PERMISSIONS.ORG_WRITE,
    );
    if (!allowed) {
      throw new ForbiddenException(
        `Missing permission "${PERMISSIONS.ORG_WRITE}"`,
      );
    }

    const entity = await this.prisma.legalEntity.create({ data: dto });

    // A brand-new entity has no role assignments at all — without this, its
    // creator (and everyone else) would be immediately locked out of it,
    // since every other write in this entity is scoped by PermissionsGuard
    // to a role assignment that can't exist yet. Whoever provisions a
    // subsidiary becomes its initial admin.
    const hrAdminRole = await this.prisma.role.findUnique({
      where: { key: 'hr-admin' },
    });
    if (hrAdminRole) {
      await this.prisma.roleAssignment.create({
        data: {
          userId: actorUserId,
          roleId: hrAdminRole.id,
          entityId: entity.id,
        },
      });
    }

    await this.audit.log({
      actorUserId,
      entityType: 'LegalEntity',
      entityId: entity.id,
      action: 'CREATE',
      after: entity,
    });

    return entity;
  }

  listLegalEntities() {
    return this.prisma.legalEntity.findMany({ where: { isActive: true } });
  }

  async createOrgUnit(actorUserId: string, dto: CreateOrgUnitDto) {
    const orgUnit = await this.prisma.orgUnit.create({ data: dto });

    await this.audit.log({
      actorUserId,
      entityType: 'OrgUnit',
      entityId: orgUnit.id,
      action: 'CREATE',
      after: orgUnit,
    });

    return orgUnit;
  }

  listOrgUnits(entityId: string) {
    return this.prisma.orgUnit.findMany({
      where: { entityId, isActive: true },
    });
  }

  async createPosition(actorUserId: string, dto: CreatePositionDto) {
    const position = await this.prisma.position.create({ data: dto });

    await this.audit.log({
      actorUserId,
      entityType: 'Position',
      entityId: position.id,
      action: 'CREATE',
      after: position,
    });

    return position;
  }

  listPositions(entityId: string) {
    return this.prisma.position.findMany({
      where: { entityId, isActive: true },
    });
  }
}
