import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';
import {
  WORKFLOW_REQUEST_APPROVED,
  WorkflowRequestApprovedEvent,
} from '../workflow/events/workflow-request-approved.event';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { CreateLeavePolicyDto } from './dto/create-leave-policy.dto';
import { SetLeaveBalanceDto } from './dto/set-leave-balance.dto';
import { SubmitLeaveRequestDto } from './dto/submit-leave-request.dto';

/**
 * Inclusive calendar-day count between two dates. Deliberately not a
 * working-day calendar (weekends/holidays excluded) — that needs a
 * per-entity holiday calendar, which is a real feature, not a one-line
 * addition. Flagged here rather than silently approximated.
 */
function calendarDays(start: Date, end: Date): number {
  const ms = end.getTime() - start.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24)) + 1;
}

@Injectable()
export class LeaveService {
  private readonly logger = new Logger(LeaveService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly workflow: WorkflowService,
  ) {}

  async createType(actorUserId: string, dto: CreateLeaveTypeDto) {
    const type = await this.prisma.leaveType.create({ data: dto });
    await this.audit.log({
      actorUserId,
      entityType: 'LeaveType',
      entityId: type.id,
      action: 'CREATE',
      after: type,
    });
    return type;
  }

  listTypes(entityId: string) {
    return this.prisma.leaveType.findMany({
      where: { entityId, isActive: true },
    });
  }

  async createPolicy(actorUserId: string, dto: CreateLeavePolicyDto) {
    const policy = await this.prisma.leavePolicy.upsert({
      where: {
        entityId_leaveTypeId: {
          entityId: dto.entityId,
          leaveTypeId: dto.leaveTypeId,
        },
      },
      update: { annualEntitlementDays: dto.annualEntitlementDays },
      create: dto,
    });
    await this.audit.log({
      actorUserId,
      entityType: 'LeavePolicy',
      entityId: policy.id,
      action: 'UPSERT',
      after: policy,
    });
    return policy;
  }

  listPolicies(entityId: string) {
    return this.prisma.leavePolicy.findMany({
      where: { entityId, isActive: true },
      include: { leaveType: true },
    });
  }

  async setBalance(actorUserId: string, dto: SetLeaveBalanceDto) {
    // entityId is only here for PermissionsGuard to scope the leave:admin check —
    // LeaveBalance itself has no entityId column (it's scoped via Employee).
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { entityId, ...balanceData } = dto;
    const balance = await this.prisma.leaveBalance.upsert({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: dto.employeeId,
          leaveTypeId: dto.leaveTypeId,
          year: dto.year,
        },
      },
      update: { openingDays: dto.openingDays },
      create: { ...balanceData, usedDays: 0 },
      include: { leaveType: true },
    });
    await this.audit.log({
      actorUserId,
      entityType: 'LeaveBalance',
      entityId: balance.id,
      action: 'UPSERT',
      after: balance,
    });
    return balance;
  }

  async myBalances(userId: string, year: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.employeeId) {
      throw new NotFoundException('No employee profile linked to this account');
    }
    return this.prisma.leaveBalance.findMany({
      where: { employeeId: user.employeeId, year },
      include: { leaveType: true },
    });
  }

  async submitRequest(actorUserId: string, dto: SubmitLeaveRequestDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: actorUserId },
    });
    if (!user?.employeeId) {
      throw new ForbiddenException(
        'Only accounts linked to an employee record can request leave',
      );
    }
    if (dto.endDate < dto.startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    const days = calendarDays(dto.startDate, dto.endDate);
    const year = dto.startDate.getFullYear();

    const balance = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: user.employeeId,
          leaveTypeId: dto.leaveTypeId,
          year,
        },
      },
    });

    // Days already tied up in this employee's other still-pending LEAVE
    // requests count against availability too — without this, nothing stops
    // someone from submitting several overlapping requests that each look
    // affordable individually but together exceed the balance, since only
    // *approval* debits usedDays, not submission.
    const pendingRequests = await this.prisma.workflowRequest.findMany({
      where: {
        requestedById: user.employeeId,
        requestType: 'LEAVE',
        status: { in: ['SUBMITTED', 'IN_APPROVAL'] },
      },
    });
    const reservedDays = pendingRequests
      .map(
        (r) =>
          r.payload as { leaveTypeId: string; startDate: string; days: number },
      )
      .filter(
        (p) =>
          p.leaveTypeId === dto.leaveTypeId &&
          new Date(p.startDate).getFullYear() === year,
      )
      .reduce((sum, p) => sum + p.days, 0);

    const available = balance
      ? Number(balance.openingDays) - Number(balance.usedDays) - reservedDays
      : 0;
    if (available < days) {
      throw new BadRequestException(
        `Requesting ${days} day(s) but only ${available} day(s) available for this leave type in ${year} (${reservedDays} day(s) already reserved by pending requests)`,
      );
    }

    return this.workflow.submit(actorUserId, {
      entityId: dto.entityId,
      requestType: 'LEAVE' as never,
      payload: {
        leaveTypeId: dto.leaveTypeId,
        startDate: dto.startDate.toISOString(),
        endDate: dto.endDate.toISOString(),
        days,
        reason: dto.reason,
      },
    });
  }

  /**
   * Debits the balance once a LEAVE request is actually approved — not at
   * submission time, so a rejected or still-pending request never touches
   * the balance. The engine has no idea this listener exists.
   */
  @OnEvent(WORKFLOW_REQUEST_APPROVED)
  async onRequestApproved(event: WorkflowRequestApprovedEvent) {
    if (event.requestType !== 'LEAVE') return;

    const { leaveTypeId, startDate, days } = event.payload as {
      leaveTypeId: string;
      startDate: string;
      days: number;
    };
    const year = new Date(startDate).getFullYear();

    const balance = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: event.requestedById,
          leaveTypeId,
          year,
        },
      },
    });
    if (!balance) {
      this.logger.warn(
        `Approved leave request ${event.requestId} has no matching balance row (employee ${event.requestedById}, type ${leaveTypeId}, year ${year}) — nothing debited`,
      );
      return;
    }

    await this.prisma.leaveBalance.update({
      where: { id: balance.id },
      data: { usedDays: { increment: days } },
    });

    await this.audit.log({
      entityType: 'LeaveBalance',
      entityId: balance.id,
      action: 'DEBIT',
      before: { usedDays: balance.usedDays },
      after: {
        usedDays: Number(balance.usedDays) + days,
        reason: `WorkflowRequest ${event.requestId}`,
      },
    });
  }
}
