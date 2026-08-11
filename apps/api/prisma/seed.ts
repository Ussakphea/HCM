/**
 * Bootstraps the one thing the API can't create through its own permission-gated
 * endpoints: the first legal entity, the first role, and the first admin user.
 * Every endpoint that creates these things requires a permission that only an
 * existing role assignment grants — this script is what breaks that circularity
 * for local/dev environments. Safe to re-run: every step is upsert-based.
 */
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ALL_PERMISSIONS, PERMISSIONS } from '../src/rbac/permissions.constants';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding permissions...');
  for (const key of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key },
    });
  }

  console.log('Seeding roles...');
  const hrAdminRole = await prisma.role.upsert({
    where: { key: 'hr-admin' },
    update: {},
    create: {
      key: 'hr-admin',
      name: 'HR Admin',
      description: 'Full administrative access within one legal entity.',
    },
  });

  await prisma.role.upsert({
    where: { key: 'manager' },
    update: {},
    create: {
      key: 'manager',
      name: 'Manager',
      description: 'Approves requests for direct reports.',
    },
  });

  await prisma.role.upsert({
    where: { key: 'employee' },
    update: {},
    create: {
      key: 'employee',
      name: 'Employee',
      description: 'Base role for self-service access.',
    },
  });

  const managerRole = await prisma.role.findUniqueOrThrow({ where: { key: 'manager' } });

  const allPermissionRecords = await prisma.permission.findMany();
  await prisma.rolePermission.deleteMany({ where: { roleId: hrAdminRole.id } });
  await prisma.rolePermission.createMany({
    data: allPermissionRecords.map((p) => ({ roleId: hrAdminRole.id, permissionId: p.id })),
  });

  const managerPermissionKeys: string[] = [
    PERMISSIONS.EMPLOYEE_READ,
    PERMISSIONS.ORG_READ,
    PERMISSIONS.WORKFLOW_APPROVE,
  ];
  const managerPermissionRecords = allPermissionRecords.filter((p) =>
    managerPermissionKeys.includes(p.key),
  );
  await prisma.rolePermission.deleteMany({ where: { roleId: managerRole.id } });
  await prisma.rolePermission.createMany({
    data: managerPermissionRecords.map((p) => ({ roleId: managerRole.id, permissionId: p.id })),
  });

  console.log('Seeding dev legal entity...');
  const entity = await prisma.legalEntity.upsert({
    where: { code: 'DEV' },
    update: {},
    create: {
      code: 'DEV',
      name: 'Dev Entity',
      country: 'KH',
      currency: 'KHR',
    },
  });

  console.log('Seeding admin user...');
  const adminEmail = process.env.ADMIN_SEED_EMAIL ?? 'admin@hcm.local';
  const adminPassword = process.env.ADMIN_SEED_PASSWORD ?? 'ChangeMe123!';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash },
    create: { email: adminEmail, passwordHash },
  });

  await prisma.roleAssignment.upsert({
    where: {
      userId_roleId_entityId: {
        userId: adminUser.id,
        roleId: hrAdminRole.id,
        entityId: entity.id,
      },
    },
    update: {},
    create: { userId: adminUser.id, roleId: hrAdminRole.id, entityId: entity.id },
  });

  console.log(`\nSeed complete.`);
  console.log(`  Entity:      ${entity.code} (${entity.id})`);
  console.log(`  Admin login: ${adminEmail} / ${adminPassword === 'ChangeMe123!' ? '(default — set ADMIN_SEED_PASSWORD)' : '(from ADMIN_SEED_PASSWORD)'}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
