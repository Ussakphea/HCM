import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { EmployeeService } from './employee.service';

@ApiTags('employees')
@Controller('employees')
export class EmployeeController {
  constructor(private readonly employees: EmployeeService) {}

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.EMPLOYEE_WRITE)
  @Post()
  create(
    @Body() dto: CreateEmployeeDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.employees.createEmployee(user.id, dto);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.EMPLOYEE_READ)
  @Get()
  list(@Query('entityId') entityId: string) {
    return this.employees.listForEntity(entityId);
  }

  /** ESS: the caller's own profile — no permission needed beyond being logged in. */
  @Get('me')
  findMine(@CurrentUser() user: CurrentUserPayload) {
    return this.employees.findMine(user.id);
  }
}
