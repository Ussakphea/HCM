import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { PERMISSIONS } from '../rbac/permissions.constants';
import { CreateWorkflowDefinitionDto } from './dto/create-workflow-definition.dto';
import { DecideRequestDto } from './dto/decide-request.dto';
import { SubmitRequestDto } from './dto/submit-request.dto';
import { WorkflowService } from './workflow.service';

@ApiTags('workflow')
@Controller('workflow')
export class WorkflowController {
  constructor(private readonly workflow: WorkflowService) {}

  @UseGuards(PermissionsGuard)
  @RequirePermission(PERMISSIONS.WORKFLOW_ADMIN)
  @Post('definitions')
  createDefinition(
    @Body() dto: CreateWorkflowDefinitionDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workflow.createDefinition(user.id, dto);
  }

  /** Any employee may submit a request for themselves — no RBAC permission needed. */
  @Post('requests')
  submit(
    @Body() dto: SubmitRequestDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workflow.submit(user.id, dto);
  }

  @Get('requests/mine')
  mine(@CurrentUser() user: CurrentUserPayload) {
    return this.workflow.myRequests(user.id);
  }

  /** Requests in this entity currently awaiting a decision from the caller. */
  @Get('requests/pending')
  pending(
    @Query('entityId') entityId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workflow.pendingApprovals(user.id, entityId);
  }

  /**
   * Approve/reject is authorized dynamically inside WorkflowService against
   * the request's configured approval chain (requester's manager, or a
   * specific role) — not by a static @RequirePermission, since "who can
   * approve" depends on which request and which step.
   */
  @Post('requests/:id/decide')
  decide(
    @Param('id') id: string,
    @Body() dto: DecideRequestDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workflow.decide(user.id, id, dto.action, dto.comment);
  }
}
