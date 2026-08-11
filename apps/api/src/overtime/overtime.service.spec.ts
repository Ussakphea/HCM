import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { OvertimeService } from './overtime.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';

describe('OvertimeService', () => {
  let service: OvertimeService;
  let prisma: {
    user: { findUnique: jest.Mock };
    overtimeClaim: { create: jest.Mock };
  };
  let audit: { log: jest.Mock };
  let workflow: { submit: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      overtimeClaim: { create: jest.fn() },
    };
    audit = { log: jest.fn() };
    workflow = { submit: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OvertimeService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: WorkflowService, useValue: workflow },
      ],
    }).compile();

    service = moduleRef.get(OvertimeService);
  });

  describe('submitRequest', () => {
    it('rejects accounts with no linked employee', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId: null });
      await expect(
        service.submitRequest('user-1', {
          entityId: 'e1',
          date: new Date('2026-08-10'),
          hours: 3,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(workflow.submit).not.toHaveBeenCalled();
    });

    it('submits through the workflow engine as an OVERTIME request', async () => {
      prisma.user.findUnique.mockResolvedValue({ employeeId: 'e1' });
      workflow.submit.mockResolvedValue({ id: 'request-1' });

      await service.submitRequest('user-1', {
        entityId: 'e1',
        date: new Date('2026-08-10'),
        hours: 3.5,
        reason: 'month-end close',
      });

      expect(workflow.submit).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          entityId: 'e1',
          requestType: 'OVERTIME',
          payload: expect.objectContaining({
            hours: 3.5,
            reason: 'month-end close',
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
        requestType: 'LEAVE',
        requestedById: 'e1',
        payload: {},
      });
      expect(prisma.overtimeClaim.create).not.toHaveBeenCalled();
    });

    it('creates an OvertimeClaim from the approved request payload', async () => {
      prisma.overtimeClaim.create.mockResolvedValue({ id: 'claim-1' });

      await service.onRequestApproved({
        requestId: 'r1',
        entityId: 'e1',
        requestType: 'OVERTIME',
        requestedById: 'employee-1',
        payload: { date: '2026-08-10T00:00:00.000Z', hours: 3.5 },
      });

      expect(prisma.overtimeClaim.create).toHaveBeenCalledWith({
        data: {
          entityId: 'e1',
          employeeId: 'employee-1',
          workflowRequestId: 'r1',
          date: new Date('2026-08-10T00:00:00.000Z'),
          hours: 3.5,
        },
      });
      expect(audit.log).toHaveBeenCalled();
    });
  });
});
