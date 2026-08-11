import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { CreateLegalEntityDto } from './dto/create-legal-entity.dto';
import { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import { CreatePositionDto } from './dto/create-position.dto';
import { OrgService } from './org.service';

@ApiTags('org')
@Controller('org')
export class OrgController {
  constructor(private readonly org: OrgService) {}

  @Post('legal-entities')
  createLegalEntity(
    @Body() dto: CreateLegalEntityDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.org.createLegalEntity(user.id, dto);
  }

  @Get('legal-entities')
  listLegalEntities() {
    return this.org.listLegalEntities();
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.ORG_WRITE)
  @Post('org-units')
  createOrgUnit(
    @Body() dto: CreateOrgUnitDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.org.createOrgUnit(user.id, dto);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.ORG_READ)
  @Get('org-units')
  listOrgUnits(@Query('entityId') entityId: string) {
    return this.org.listOrgUnits(entityId);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.ORG_WRITE)
  @Post('positions')
  createPosition(
    @Body() dto: CreatePositionDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.org.createPosition(user.id, dto);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.ORG_READ)
  @Get('positions')
  listPositions(@Query('entityId') entityId: string) {
    return this.org.listPositions(entityId);
  }
}
