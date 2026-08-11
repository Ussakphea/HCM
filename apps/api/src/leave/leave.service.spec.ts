import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { LeaveService } from './leave.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';

describe('LeaveService', () => {
  let service: LeaveService;
  let prisma: {
    user: { findUnique: jest.Mock };
    leaveBalance: {
      findUnique: jest.Mock;
      update: jest.Mock;
      upsert: jest.Mock;
    };
    workflowRequest: { findMany: jest.Mock };
  };
  let audit: { log: jest.Mock };
  let workflow: { submit: jest.Mock };

  const employeeId = 'employee-1';
  const leaveTypeId = 'leave-type-annual';

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      leaveBalance: {
        findUnique: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      workflowRequest: { findMany: jest.fn() },
    };
    audit = { log: jest.fn() };
    workflow = { submit: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        LeaveService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: WorkflowService, useValue: workflow },
      ],
    }).compile();

    service = moduleRef.get(LeaveService);
  });

  describe('submitRequest', () => {
    it('rejects accounts with no linked employee', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId: null });
      await expect(
        service.submitRequest('user-1', {
          entityId: 'e1',
          leaveTypeId,
          startDate: new Date('2026-09-01'),
          endDate: new Date('2026-09-03'),
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects an endDate before startDate', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId });
      await expect(
        service.submitRequest('user-1', {
          entityId: 'e1',
          leaveTypeId,
          startDate: new Date('2026-09-03'),
          endDate: new Date('2026-09-01'),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a request that exceeds the remaining balance', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId });
      prisma.leaveBalance.findUnique.mockResolvedValue({
        openingDays: 5,
        usedDays: 0,
      });
      prisma.workflowRequest.findMany.mockResolvedValue([]);

      await expect(
        service.submitRequest('user-1', {
          entityId: 'e1',
          leaveTypeId,
          startDate: new Date('2026-09-01'),
          endDate: new Date('2026-09-10'), // 10 days, only 5 available
        }),
      ).rejects.toThrow(BadRequestException);
      expect(workflow.submit).not.toHaveBeenCalled();
    });

    it("counts days reserved by the employee's other pending requests against availability", async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId });
      prisma.leaveBalance.findUnique.mockResolvedValue({
        openingDays: 10,
        usedDays: 0,
      });
      prisma.workflowRequest.findMany.mockResolvedValue([
        {
          payload: {
            leaveTypeId,
            startDate: '2026-06-01T00:00:00.000Z',
            days: 7,
          },
        },
      ]);

      // 10 available - 7 reserved = 3 left; requesting 4 should fail
      await expect(
        service.submitRequest('user-1', {
          entityId: 'e1',
          leaveTypeId,
          startDate: new Date('2026-09-01'),
          endDate: new Date('2026-09-04'),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('ignores pending requests for a different leave type when reserving', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId });
      prisma.leaveBalance.findUnique.mockResolvedValue({
        openingDays: 10,
        usedDays: 0,
      });
      prisma.workflowRequest.findMany.mockResolvedValue([
        {
          payload: {
            leaveTypeId: 'other-type',
            startDate: '2026-06-01T00:00:00.000Z',
            days: 7,
          },
        },
      ]);
      workflow.submit.mockResolvedValue({ id: 'request-1' });

      await service.submitRequest('user-1', {
        entityId: 'e1',
        leaveTypeId,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2026-09-04'), // 4 days, all 10 still available
      });

      expect(workflow.submit).toHaveBeenCalled();
    });

    it('submits through the workflow engine when enough balance is available', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId });
      prisma.leaveBalance.findUnique.mockResolvedValue({
        openingDays: 14,
        usedDays: 0,
      });
      prisma.workflowRequest.findMany.mockResolvedValue([]);
      workflow.submit.mockResolvedValue({
        id: 'request-1',
        status: 'SUBMITTED',
      });

      const result = await service.submitRequest('user-1', {
        entityId: 'e1',
        leaveTypeId,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2026-09-03'),
        reason: 'Family trip',
      });

      expect(result).toEqual({ id: 'request-1', status: 'SUBMITTED' });
      expect(workflow.submit).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          entityId: 'e1',
          requestType: 'LEAVE',
          payload: expect.objectContaining({
            leaveTypeId,
            days: 3,
            reason: 'Family trip',
          }),
        }),
      );
    });
  });

  describe('onRequestApproved', () => {
    it('ignores events for other request types', async () => {
      await service.onRequestApproved({
        requestId: 'r1',
        entityId: 'e1',
        requestType: 'OVERTIME',
        requestedById: employeeId,
        payload: {},
      });
      expect(prisma.leaveBalance.findUnique).not.toHaveBeenCalled();
    });

    it('debits the matching balance by the approved number of days', async () => {
      prisma.leaveBalance.findUnique.mockResolvedValue({
        id: 'balance-1',
        openingDays: 14,
        usedDays: 3,
      });

      await service.onRequestApproved({
        requestId: 'r1',
        entityId: 'e1',
        requestType: 'LEAVE',
        requestedById: employeeId,
        payload: {
          leaveTypeId,
          startDate: '2026-09-01T00:00:00.000Z',
          days: 3,
        },
      });

      expect(prisma.leaveBalance.update).toHaveBeenCalledWith({
        where: { id: 'balance-1' },
        data: { usedDays: { increment: 3 } },
      });
      expect(audit.log).toHaveBeenCalled();
    });

    it('logs and skips silently when no matching balance row exists', async () => {
      prisma.leaveBalance.findUnique.mockResolvedValue(null);

      await service.onRequestApproved({
        requestId: 'r1',
        entityId: 'e1',
        requestType: 'LEAVE',
        requestedById: employeeId,
        payload: {
          leaveTypeId,
          startDate: '2026-09-01T00:00:00.000Z',
          days: 3,
        },
      });

      expect(prisma.leaveBalance.update).not.toHaveBeenCalled();
    });
  });
});
