import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { AttendanceService } from './attendance.service';

@ApiTags('attendance')
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post('clock-in')
  clockIn(@CurrentUser() user: CurrentUserPayload) {
    return this.attendance.clockIn(user.id);
  }

  @Post('clock-out')
  clockOut(@CurrentUser() user: CurrentUserPayload) {
    return this.attendance.clockOut(user.id);
  }

  @Get('mine')
  mine(@CurrentUser() user: CurrentUserPayload) {
    return this.attendance.myRecords(user.id);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.ATTENDANCE_READ)
  @Get()
  list(@Query('entityId') entityId: string) {
    return this.attendance.listForEntity(entityId);
  }
}
