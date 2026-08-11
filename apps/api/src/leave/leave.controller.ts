import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { CreateLeavePolicyDto } from './dto/create-leave-policy.dto';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { SetLeaveBalanceDto } from './dto/set-leave-balance.dto';
import { SubmitLeaveRequestDto } from './dto/submit-leave-request.dto';
import { LeaveService } from './leave.service';

@ApiTags('leave')
@Controller('leave')
export class LeaveController {
  constructor(private readonly leave: LeaveService) {}

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.LEAVE_ADMIN)
  @Post('types')
  createType(
    @Body() dto: CreateLeaveTypeDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leave.createType(user.id, dto);
  }

  /** Leave type/policy catalog isn't sensitive — any authenticated user can read it. */
  @Get('types')
  listTypes(@Query('entityId') entityId: string) {
    return this.leave.listTypes(entityId);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.LEAVE_ADMIN)
  @Post('policies')
  createPolicy(
    @Body() dto: CreateLeavePolicyDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leave.createPolicy(user.id, dto);
  }

  @Get('policies')
  listPolicies(@Query('entityId') entityId: string) {
    return this.leave.listPolicies(entityId);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.LEAVE_ADMIN)
  @Post('balances')
  setBalance(
    @Body() dto: SetLeaveBalanceDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leave.setBalance(user.id, dto);
  }

  /** ESS: the caller's own balances — no permission needed beyond being logged in. */
  @Get('balances/mine')
  myBalances(
    @Query('year') year: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leave.myBalances(
      user.id,
      year ? parseInt(year, 10) : new Date().getFullYear(),
    );
  }

  /** Any employee may request their own leave — validated against their own balance. */
  @Post('requests')
  submit(
    @Body() dto: SubmitLeaveRequestDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leave.submitRequest(user.id, dto);
  }
}
