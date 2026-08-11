import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from '../../generated/prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Runs `fn` inside a transaction with the Postgres session variable the
   * entity_isolation RLS policies key off (see
   * prisma/migrations/*_entity_row_level_security). This is the
   * defense-in-depth layer underneath the entity_id filter every service is
   * still required to apply explicitly — it exists for the case where a
   * query forgets that filter, not as a substitute for writing it.
   */
  async forEntity<T>(
    entityId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_entity_id', ${entityId}, true)`;
      return fn(tx);
    });
  }
}
