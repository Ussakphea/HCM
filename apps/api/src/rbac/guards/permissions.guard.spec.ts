import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissionsGuard } from './permissions.guard';

function contextWith(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let prisma: { roleAssignment: { findFirst: jest.Mock } };
  let reflector: { getAllAndOverride: jest.Mock };

  beforeEach(async () => {
    prisma = { roleAssignment: { findFirst: jest.fn() } };
    reflector = { getAllAndOverride: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PermissionsGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: Reflector, useValue: reflector },
      ],
    }).compile();

    guard = moduleRef.get(PermissionsGuard);
  });

  it('allows the request through when the route requires no permission', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    const ctx = contextWith({ user: { id: 'u1' } });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(prisma.roleAssignment.findFirst).not.toHaveBeenCalled();
  });

  it('rejects when no entityId can be resolved from params, body, or query', async () => {
    reflector.getAllAndOverride.mockReturnValue('employee:write');
    const ctx = contextWith({
      user: { id: 'u1' },
      params: {},
      body: {},
      query: {},
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('rejects when the user has no matching role assignment granting the permission', async () => {
    reflector.getAllAndOverride.mockReturnValue('employee:write');
    prisma.roleAssignment.findFirst.mockResolvedValue(null);
    const ctx = contextWith({
      user: { id: 'u1' },
      params: {},
      body: { entityId: 'e1' },
      query: {},
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('allows the request through when a role assignment grants the permission in that entity', async () => {
    reflector.getAllAndOverride.mockReturnValue('employee:write');
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 'grant-1' });
    const ctx = contextWith({
      user: { id: 'u1' },
      params: { entityId: 'e1' },
      body: {},
      query: {},
    });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('scopes the permission check to the resolved entity, not just the user', async () => {
    reflector.getAllAndOverride.mockReturnValue('employee:write');
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 'grant-1' });
    const ctx = contextWith({
      user: { id: 'u1' },
      params: {},
      body: { entityId: 'e2' },
      query: {},
    });

    await guard.canActivate(ctx);

    expect(prisma.roleAssignment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'u1', entityId: 'e2' }),
      }),
    );
  });
});
