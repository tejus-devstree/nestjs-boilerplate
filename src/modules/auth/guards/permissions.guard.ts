import { CanActivate, ExecutionContext, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { MESSAGE_CODE } from '../../../common/constants/message-code.enum';
import { Permission, permissionsFor } from '../../../common/constants/permission.enum';
import type { JwtUser } from '../../../common/decorators/current-user.decorator';
import { PERMISSIONS_KEY } from '../../../common/decorators/require-permissions.decorator';
import { AppException } from '../../../common/exceptions/app.exception';

/**
 * The authorization decision, registered as an APP_GUARD after JwtAuthGuard.
 * By the time it runs, request.user is the account JwtStrategy just re-read
 * from the database — which is why a demotion bites on the very next request
 * even though the access token still says "admin": the token's role claim is
 * never consulted.
 *
 * Routes without @RequirePermissions pass untouched. Access to a user's own
 * rows is the services' job (loadOwned / loadReadable), not this guard's.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const required = this.reflector.getAllAndMerge<Permission[]>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]) ?? [];
        if (!required.length) return true;

        // Only reachable on a route that is both @Public() and gated. Fail
        // closed rather than read "no caller" as "no restriction".
        const user = context.switchToHttp().getRequest<Request & { user?: JwtUser }>().user;
        if (!user) throw new UnauthorizedException(MESSAGE_CODE.UNAUTHORIZED);

        const granted = new Set<Permission>(permissionsFor(user.role));
        if (!required.every((permission) => granted.has(permission))) {
            throw new AppException(MESSAGE_CODE.FORBIDDEN, HttpStatus.FORBIDDEN);
        }
        return true;
    }
}
