import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { SubmitOvertimeRequestDto } from './dto/submit-overtime-request.dto';
import { OvertimeService } from './overtime.service';

@ApiTags('overtime')
@Controller('overtime')
export class OvertimeController {
  constructor(private readonly overtime: OvertimeService) {}

  @Post('requests')
  submit(
    @Body() dto: SubmitOvertimeRequestDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.overtime.submitRequest(user.id, dto);
  }

  @Get('claims/mine')
  mine(@CurrentUser() user: CurrentUserPayload) {
    return this.overtime.myClaims(user.id);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.ATTENDANCE_READ)
  @Get('claims')
  list(@Query('entityId') entityId: string) {
    return this.overtime.listForEntity(entityId);
  }
}
