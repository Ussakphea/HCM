import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { PermissionKey } from '../permissions.constants';

interface RequestWithAuthContext extends Request {
  user?: { id: string };
  body: Record<string, unknown>;
}

/**
 * Checks permissions fresh from the database on every request rather than
 * trusting a snapshot embedded in the JWT — a permission or role change
 * (in particular, offboarding) takes effect on the next request, not after
 * the token happens to expire up to JWT_EXPIRES_IN later.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<
      PermissionKey | undefined
    >(PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    if (!required) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuthContext>();
    const userId = request.user?.id;
    const entityId: string | undefined =
      (request.params?.entityId as string | undefined) ??
      (request.body?.entityId as string | undefined) ??
      (request.query?.entityId as string | undefined);

    if (!userId) {
      throw new ForbiddenException('Not authenticated');
    }
    if (!entityId) {
      throw new ForbiddenException(
        'This action requires an entityId (route param, body, or query) to check permissions against',
      );
    }

    const grant = await this.prisma.roleAssignment.findFirst({
      where: {
        userId,
        entityId,
        role: { permissions: { some: { permission: { key: required } } } },
      },
    });

    if (!grant) {
      throw new ForbiddenException(
        `Missing permission "${required}" in entity ${entityId}`,
      );
    }

    return true;
  }
}
