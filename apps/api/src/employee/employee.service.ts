import { Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';

@Injectable()
export class EmployeeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Creates the Employee Master record and provisions its User login in one
   * transaction — an Employee without a way to log into ESS is a dead end,
   * and a User with no Employee link is meaningless outside the seeded admin.
   * Returns a one-time temporary password; it is never stored in plaintext
   * and this is the only place it's ever visible.
   */
  async createEmployee(actorUserId: string, dto: CreateEmployeeDto) {
    const tempPassword = crypto.randomBytes(9).toString('base64url');
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const employee = await this.prisma.forEntity(dto.entityId, async (tx) => {
      const created = await tx.employee.create({
        data: {
          entityId: dto.entityId,
          employeeNumber: dto.employeeNumber,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          hireDate: dto.hireDate,
          orgUnitId: dto.orgUnitId,
          positionId: dto.positionId,
          managerId: dto.managerId,
        },
      });

      await tx.user.create({
        data: {
          email: dto.loginEmail,
          passwordHash,
          employeeId: created.id,
        },
      });

      return created;
    });

    await this.audit.log({
      actorUserId,
      entityType: 'Employee',
      entityId: employee.id,
      action: 'CREATE',
      after: employee,
    });

    return { employee, tempPassword };
  }

  listForEntity(entityId: string) {
    return this.prisma.employee.findMany({
      where: { entityId },
      include: { orgUnit: true, position: true },
    });
  }

  async findMine(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        employee: { include: { orgUnit: true, position: true, manager: true } },
      },
    });
    if (!user?.employee) {
      throw new NotFoundException('No employee profile linked to this account');
    }
    return user.employee;
  }
}
