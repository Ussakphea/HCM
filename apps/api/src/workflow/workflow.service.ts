import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateWorkflowDefinitionDto } from './dto/create-workflow-definition.dto';
import { SubmitRequestDto } from './dto/submit-request.dto';
import {
  WORKFLOW_REQUEST_APPROVED,
  WorkflowRequestApprovedEvent,
} from './events/workflow-request-approved.event';

@Injectable()
export class WorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  async createDefinition(
    actorUserId: string,
    dto: CreateWorkflowDefinitionDto,
  ) {
    const definition = await this.prisma.workflowDefinition.create({
      data: {
        entityId: dto.entityId,
        requestType: dto.requestType,
        name: dto.name,
        steps: {
          create: dto.steps.map((s) => ({
            stepOrder: s.stepOrder,
            approverType: s.approverType,
            roleId: s.roleId,
          })),
        },
      },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });

    await this.audit.log({
      actorUserId,
      entityType: 'WorkflowDefinition',
      entityId: definition.id,
      action: 'CREATE',
      after: definition,
    });

    return definition;
  }

  async submit(actorUserId: string, dto: SubmitRequestDto) {
    const actorEmployeeId = await this.requireEmployeeId(actorUserId);

    const definition = await this.prisma.workflowDefinition.findUnique({
      where: {
        entityId_requestType: {
          entityId: dto.entityId,
          requestType: dto.requestType,
        },
      },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
    if (!definition?.isActive || definition.steps.length === 0) {
      throw new BadRequestException(
        `No active workflow is configured for ${dto.requestType} in this entity yet`,
      );
    }

    const request = await this.prisma.workflowRequest.create({
      data: {
        entityId: dto.entityId,
        workflowDefinitionId: definition.id,
        requestedById: actorEmployeeId,
        requestType: dto.requestType,
        status: 'SUBMITTED',
        currentStep: definition.steps[0].stepOrder,
        payload: dto.payload as never,
        submittedAt: new Date(),
      },
    });

    await this.audit.log({
      actorUserId,
      entityType: 'WorkflowRequest',
      entityId: request.id,
      action: 'SUBMIT',
      after: request,
    });

    return request;
  }

  async decide(
    actorUserId: string,
    requestId: string,
    action: 'APPROVE' | 'REJECT',
    comment?: string,
  ) {
    const actorEmployeeId = await this.requireEmployeeId(actorUserId);

    const request = await this.prisma.workflowRequest.findUnique({
      where: { id: requestId },
      include: {
        requestedBy: true,
        workflowDefinition: {
          include: { steps: { orderBy: { stepOrder: 'asc' } } },
        },
      },
    });
    if (!request) {
      throw new NotFoundException('Request not found');
    }
    if (request.status !== 'SUBMITTED' && request.status !== 'IN_APPROVAL') {
      throw new BadRequestException(`Request is already ${request.status}`);
    }

    const steps = request.workflowDefinition.steps;
    const currentStepDef = steps.find(
      (s) => s.stepOrder === request.currentStep,
    );
    if (!currentStepDef) {
      throw new BadRequestException(
        "No approval step configured for the request's current state",
      );
    }

    const canApprove = await this.isValidApprover(
      currentStepDef,
      request,
      actorEmployeeId,
    );
    if (!canApprove) {
      throw new ForbiddenException('You are not the approver for this step');
    }

    await this.prisma.workflowApproval.create({
      data: {
        requestId: request.id,
        stepOrder: request.currentStep,
        approverId: actorEmployeeId,
        action,
        comment,
      },
    });

    const isLastStep =
      currentStepDef.stepOrder === steps[steps.length - 1].stepOrder;
    const updated = await this.prisma.workflowRequest.update({
      where: { id: request.id },
      data:
        action === 'REJECT'
          ? { status: 'REJECTED', decidedAt: new Date() }
          : isLastStep
            ? { status: 'APPROVED', decidedAt: new Date() }
            : { status: 'IN_APPROVAL', currentStep: request.currentStep + 1 },
    });

    await this.audit.log({
      actorUserId,
      entityType: 'WorkflowRequest',
      entityId: request.id,
      action,
      before: { status: request.status, currentStep: request.currentStep },
      after: { status: updated.status, currentStep: updated.currentStep },
    });

    if (updated.status === 'APPROVED') {
      this.events.emit(
        WORKFLOW_REQUEST_APPROVED,
        new WorkflowRequestApprovedEvent(
          request.id,
          request.entityId,
          request.requestType,
          request.requestedById,
          request.payload as Record<string, unknown>,
        ),
      );
    }

    return updated;
  }

  async myRequests(actorUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: actorUserId },
    });
    if (!user?.employeeId) {
      return [];
    }
    return this.prisma.workflowRequest.findMany({
      where: { requestedById: user.employeeId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Requests in `entityId` currently awaiting a decision from `actorUserId`
   * specifically — resolved the same way `decide()` checks whether an
   * approval attempt is valid, just run as a filter instead of a gate. This
   * is the Phase 1 gap: without it, an approver has no way to discover what
   * needs their attention short of already knowing a request's id.
   */
  async pendingApprovals(actorUserId: string, entityId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: actorUserId },
    });
    if (!user?.employeeId) {
      return [];
    }

    const requests = await this.prisma.workflowRequest.findMany({
      where: { entityId, status: { in: ['SUBMITTED', 'IN_APPROVAL'] } },
      include: {
        requestedBy: true,
        workflowDefinition: {
          include: { steps: { orderBy: { stepOrder: 'asc' } } },
        },
      },
      orderBy: { submittedAt: 'asc' },
    });

    const pending: typeof requests = [];
    for (const request of requests) {
      const stepDef = request.workflowDefinition.steps.find(
        (s) => s.stepOrder === request.currentStep,
      );
      if (!stepDef) continue;
      if (await this.isValidApprover(stepDef, request, user.employeeId)) {
        pending.push(request);
      }
    }
    return pending;
  }

  private async requireEmployeeId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.employeeId) {
      throw new ForbiddenException(
        'Only accounts linked to an employee record can do this',
      );
    }
    return user.employeeId;
  }

  private async isValidApprover(
    stepDef: { approverType: string; roleId: string | null },
    request: { entityId: string; requestedBy: { managerId: string | null } },
    approverEmployeeId: string,
  ): Promise<boolean> {
    if (stepDef.approverType === 'REQUESTER_MANAGER') {
      return request.requestedBy.managerId === approverEmployeeId;
    }

    // ROLE: the approver must hold stepDef.roleId in the request's entity.
    const approverEmployee = await this.prisma.employee.findUnique({
      where: { id: approverEmployeeId },
      include: { user: true },
    });
    if (!approverEmployee?.user || !stepDef.roleId) {
      return false;
    }
    const grant = await this.prisma.roleAssignment.findFirst({
      where: {
        userId: approverEmployee.user.id,
        entityId: request.entityId,
        roleId: stepDef.roleId,
      },
    });
    return grant !== null;
  }
}
