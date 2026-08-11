import { Test } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: { findUnique: jest.Mock; update: jest.Mock } };
  let jwt: { signAsync: jest.Mock };

  beforeEach(async () => {
    prisma = { user: { findUnique: jest.fn(), update: jest.fn() } };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('rejects an unknown email without revealing whether the account exists', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.login('nobody@hcm.local', 'whatever123'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a deactivated account even with the correct password', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'x@hcm.local',
      passwordHash,
      isActive: false,
    });
    await expect(
      service.login('x@hcm.local', 'correct-password'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an incorrect password', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'x@hcm.local',
      passwordHash,
      isActive: true,
    });
    await expect(
      service.login('x@hcm.local', 'wrong-password'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('issues a JWT and records lastLoginAt on success', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'x@hcm.local',
      passwordHash,
      isActive: true,
      employeeId: 'e1',
    });
    prisma.user.update.mockResolvedValue({});

    const result = await service.login('x@hcm.local', 'correct-password');

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.user).toEqual({
      id: 'u1',
      email: 'x@hcm.local',
      employeeId: 'e1',
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { lastLoginAt: expect.any(Date) },
    });
  });
});
