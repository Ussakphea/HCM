import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';
import {
  WORKFLOW_REQUEST_APPROVED,
  WorkflowRequestApprovedEvent,
} from '../workflow/events/workflow-request-approved.event';
import { SubmitOvertimeRequestDto } from './dto/submit-overtime-request.dto';

@Injectable()
export class OvertimeService {
  private readonly logger = new Logger(OvertimeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly workflow: WorkflowService,
  ) {}

  async submitRequest(actorUserId: string, dto: SubmitOvertimeRequestDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: actorUserId },
    });
    if (!user?.employeeId) {
      throw new ForbiddenException(
        'Only accounts linked to an employee record can claim overtime',
      );
    }

    return this.workflow.submit(actorUserId, {
      entityId: dto.entityId,
      requestType: 'OVERTIME' as never,
      payload: {
        date: dto.date.toISOString(),
        hours: dto.hours,
        reason: dto.reason,
      },
    });
  }

  async myClaims(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.employeeId) return [];
    return this.prisma.overtimeClaim.findMany({
      where: { employeeId: user.employeeId },
      orderBy: { date: 'desc' },
    });
  }

  listForEntity(entityId: string) {
    return this.prisma.overtimeClaim.findMany({
      where: { entityId },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeNumber: true },
        },
      },
      orderBy: { date: 'desc' },
    });
  }

  /**
   * Turns an approved OVERTIME workflow request into the payroll-input-shaped
   * OvertimeClaim record — the request itself stays the approval trail.
   */
  @OnEvent(WORKFLOW_REQUEST_APPROVED)
  async onRequestApproved(event: WorkflowRequestApprovedEvent) {
    if (event.requestType !== 'OVERTIME') return;

    const { date, hours } = event.payload as { date: string; hours: number };

    const claim = await this.prisma.overtimeClaim.create({
      data: {
        entityId: event.entityId,
        employeeId: event.requestedById,
        workflowRequestId: event.requestId,
        date: new Date(date),
        hours,
      },
    });

    await this.audit.log({
      entityType: 'OvertimeClaim',
      entityId: claim.id,
      action: 'CREATE',
      after: claim,
    });

    this.logger.log(
      `Created overtime claim ${claim.id} from approved request ${event.requestId}`,
    );
  }
}
