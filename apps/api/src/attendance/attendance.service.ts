import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/**
 * Expected start time used to classify a clock-in as ON_TIME vs LATE. A flat
 * constant for Phase 2 — per-entity work schedules are a real feature
 * (shift patterns, timezones) that belongs in its own migration, not bolted
 * on here as a guess.
 */
const EXPECTED_START_HOUR = 9;
const GRACE_MINUTES = 15;

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async requireEmployee(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.employeeId) {
      throw new ForbiddenException(
        'Only accounts linked to an employee record can clock in/out',
      );
    }
    return this.prisma.employee.findUniqueOrThrow({
      where: { id: user.employeeId },
    });
  }

  private todayDateOnly(): Date {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }

  async clockIn(userId: string) {
    const employee = await this.requireEmployee(userId);
    const date = this.todayDateOnly();

    const existing = await this.prisma.attendanceRecord.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date } },
    });
    if (existing?.clockIn) {
      throw new BadRequestException('Already clocked in today');
    }

    const now = new Date();
    const expected = new Date(now);
    expected.setHours(EXPECTED_START_HOUR, GRACE_MINUTES, 0, 0);
    const status = now > expected ? 'LATE' : 'ON_TIME';

    const record = await this.prisma.attendanceRecord.upsert({
      where: { employeeId_date: { employeeId: employee.id, date } },
      update: { clockIn: now, status },
      create: {
        entityId: employee.entityId,
        employeeId: employee.id,
        date,
        clockIn: now,
        status,
      },
    });

    await this.audit.log({
      actorUserId: userId,
      entityType: 'AttendanceRecord',
      entityId: record.id,
      action: 'CLOCK_IN',
      after: record,
    });

    return record;
  }

  async clockOut(userId: string) {
    const employee = await this.requireEmployee(userId);
    const date = this.todayDateOnly();

    const existing = await this.prisma.attendanceRecord.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date } },
    });
    if (!existing?.clockIn) {
      throw new BadRequestException('Must clock in before clocking out');
    }
    if (existing.clockOut) {
      throw new BadRequestException('Already clocked out today');
    }

    const record = await this.prisma.attendanceRecord.update({
      where: { id: existing.id },
      data: { clockOut: new Date() },
    });

    await this.audit.log({
      actorUserId: userId,
      entityType: 'AttendanceRecord',
      entityId: record.id,
      action: 'CLOCK_OUT',
      after: record,
    });

    return record;
  }

  async myRecords(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.employeeId) return [];
    return this.prisma.attendanceRecord.findMany({
      where: { employeeId: user.employeeId },
      orderBy: { date: 'desc' },
      take: 31,
    });
  }

  listForEntity(entityId: string) {
    return this.prisma.attendanceRecord.findMany({
      where: { entityId },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeNumber: true },
        },
      },
      orderBy: { date: 'desc' },
      take: 100,
    });
  }
}
