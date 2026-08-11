import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WorkflowService } from './workflow.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('WorkflowService.decide — approver resolution', () => {
  let service: WorkflowService;
  let prisma: {
    user: { findUnique: jest.Mock };
    workflowRequest: { findUnique: jest.Mock; update: jest.Mock };
    workflowApproval: { create: jest.Mock };
    employee: { findUnique: jest.Mock };
    roleAssignment: { findFirst: jest.Mock };
  };
  let audit: { log: jest.Mock };
  let events: { emit: jest.Mock };

  const entityId = 'entity-1';
  const managerId = 'employee-manager';
  const otherId = 'employee-other';
  const requestId = 'request-1';

  function baseRequest(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      id: requestId,
      entityId,
      currentStep: 1,
      status: 'SUBMITTED',
      requestedBy: { managerId },
      workflowDefinition: {
        steps: [
          { stepOrder: 1, approverType: 'REQUESTER_MANAGER', roleId: null },
        ],
      },
      ...overrides,
    };
  }

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      workflowRequest: { findUnique: jest.fn(), update: jest.fn() },
      workflowApproval: { create: jest.fn() },
      employee: { findUnique: jest.fn() },
      roleAssignment: { findFirst: jest.fn() },
    };
    audit = { log: jest.fn() };
    events = { emit: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        WorkflowService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: EventEmitter2, useValue: events },
      ],
    }).compile();

    service = moduleRef.get(WorkflowService);
  });

  it("lets the requester's manager approve a REQUESTER_MANAGER step", async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: managerId });
    prisma.workflowRequest.findUnique.mockResolvedValue(baseRequest());
    prisma.workflowRequest.update.mockResolvedValue({
      status: 'APPROVED',
      currentStep: 1,
    });

    await service.decide('user-manager', requestId, 'APPROVE');

    expect(prisma.workflowApproval.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          approverId: managerId,
          action: 'APPROVE',
        }),
      }),
    );
    expect(prisma.workflowRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'APPROVED', decidedAt: expect.any(Date) },
      }),
    );
    expect(events.emit).toHaveBeenCalledWith(
      'workflow.request.approved',
      expect.objectContaining({ requestId, entityId }),
    );
  });

  it('does not emit an approval event when a request is rejected instead', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: managerId });
    prisma.workflowRequest.findUnique.mockResolvedValue(baseRequest());
    prisma.workflowRequest.update.mockResolvedValue({
      status: 'REJECTED',
      currentStep: 1,
    });

    await service.decide('user-manager', requestId, 'REJECT');

    expect(events.emit).not.toHaveBeenCalled();
  });

  it("rejects an approval attempt from someone who is not the requester's manager", async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: otherId });
    prisma.workflowRequest.findUnique.mockResolvedValue(baseRequest());

    await expect(
      service.decide('user-other', requestId, 'APPROVE'),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.workflowApproval.create).not.toHaveBeenCalled();
  });

  it("rejects a request even from the requester's manager if a REJECT is submitted", async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: managerId });
    prisma.workflowRequest.findUnique.mockResolvedValue(baseRequest());
    prisma.workflowRequest.update.mockResolvedValue({
      status: 'REJECTED',
      currentStep: 1,
    });

    await service.decide(
      'user-manager',
      requestId,
      'REJECT',
      'Not enough notice',
    );

    expect(prisma.workflowRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'REJECTED', decidedAt: expect.any(Date) },
      }),
    );
  });

  it('advances to the next step instead of approving when more steps remain', async () => {
    prisma.user.findUnique.mockResolvedValue({ employeeId: managerId });
    prisma.workflowRequest.findUnique.mockResolvedValue(
      baseRequest({
        workflowDefinition: {
          steps: [
            { stepOrder: 1, approverType: 'REQUESTER_MANAGER', roleId: null },
            { stepOrder: 2, approverType: 'ROLE', roleId: 'role-hr-admin' },
          ],
        },
      }),
    );
    prisma.workflowRequest.update.mockResolvedValue({
      status: 'IN_APPROVAL',
      currentStep: 2,
    });

    await service.decide('user-manager', requestId, 'APPROVE');

    expect(prisma.workflowRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'IN_APPROVAL', currentStep: 2 },
      }),
    );
  });

  it('checks role membership for a ROLE step, not manager relationship', async () => {
    const approverEmployeeId = 'employee-hr-admin';
    prisma.user.findUnique.mockResolvedValue({
      employeeId: approverEmployeeId,
    });
    prisma.workflowRequest.findUnique.mockResolvedValue(
      baseRequest({
        currentStep: 2,
        workflowDefinition: {
          steps: [
            { stepOrder: 2, approverType: 'ROLE', roleId: 'role-hr-admin' },
          ],
        },
      }),
    );
    prisma.employee.findUnique.mockResolvedValue({
      user: { id: 'user-hr-admin' },
    });
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 'grant-1' });
    prisma.workflowRequest.update.mockResolvedValue({
      status: 'APPROVED',
      currentStep: 2,
    });

    await service.decide('user-hr-admin', requestId, 'APPROVE');

    expect(prisma.roleAssignment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-hr-admin', entityId, roleId: 'role-hr-admin' },
      }),
    );
    expect(prisma.workflowApproval.create).toHaveBeenCalled();
  });

  it('rejects a ROLE-step approval when the caller does not hold that role in this entity', async () => {
    prisma.user.findUnique.mockResolvedValue({
      employeeId: 'employee-no-role',
    });
    prisma.workflowRequest.findUnique.mockResolvedValue(
      baseRequest({
        currentStep: 2,
        workflowDefinition: {
          steps: [
            { stepOrder: 2, approverType: 'ROLE', roleId: 'role-hr-admin' },
          ],
        },
      }),
    );
    prisma.employee.findUnique.mockResolvedValue({
      user: { id: 'user-no-role' },
    });
    prisma.roleAssignment.findFirst.mockResolvedValue(null);

    await expect(
      service.decide('user-no-role', requestId, 'APPROVE'),
    ).rejects.toThrow(ForbiddenException);
  });
});
