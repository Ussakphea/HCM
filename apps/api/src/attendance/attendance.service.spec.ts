import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('AttendanceService', () => {
  let service: AttendanceService;
  let prisma: {
    user: { findUnique: jest.Mock };
    employee: { findUniqueOrThrow: jest.Mock };
    attendanceRecord: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
      update: jest.Mock;
    };
  };
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      employee: { findUniqueOrThrow: jest.fn() },
      attendanceRecord: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
    };
    audit = { log: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AttendanceService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = moduleRef.get(AttendanceService);
  });

  it('rejects clock-in for accounts with no linked employee', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: null });
    await expect(service.clockIn('user-1')).rejects.toThrow(ForbiddenException);
  });

  it('rejects a second clock-in on the same day', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: 'e1' });
    prisma.employee.findUniqueOrThrow.mockResolvedValue({
      id: 'e1',
      entityId: 'entity-1',
    });
    prisma.attendanceRecord.findUnique.mockResolvedValue({
      clockIn: new Date(),
    });

    await expect(service.clockIn('user-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.attendanceRecord.upsert).not.toHaveBeenCalled();
  });

  it('rejects clock-out before any clock-in', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: 'e1' });
    prisma.employee.findUniqueOrThrow.mockResolvedValue({
      id: 'e1',
      entityId: 'entity-1',
    });
    prisma.attendanceRecord.findUnique.mockResolvedValue(null);

    await expect(service.clockOut('user-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects a second clock-out on the same day', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: 'e1' });
    prisma.employee.findUniqueOrThrow.mockResolvedValue({
      id: 'e1',
      entityId: 'entity-1',
    });
    prisma.attendanceRecord.findUnique.mockResolvedValue({
      id: 'rec-1',
      clockIn: new Date(),
      clockOut: new Date(),
    });

    await expect(service.clockOut('user-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.attendanceRecord.update).not.toHaveBeenCalled();
  });

  it('records a successful clock-out against the existing record', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: 'e1' });
    prisma.employee.findUniqueOrThrow.mockResolvedValue({
      id: 'e1',
      entityId: 'entity-1',
    });
    prisma.attendanceRecord.findUnique.mockResolvedValue({
      id: 'rec-1',
      clockIn: new Date(),
      clockOut: null,
    });
    prisma.attendanceRecord.update.mockResolvedValue({ id: 'rec-1' });

    await service.clockOut('user-1');

    expect(prisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'rec-1' } }),
    );
    expect(audit.log).toHaveBeenCalled();
  });
});
