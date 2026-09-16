import { applyDecorators, HttpStatus, SetMetadata } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { getMessage, MESSAGE_CODE } from '../constants/message-code.enum';
import { Permission } from '../constants/permission.enum';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Gates a route (or a whole controller) on permissions, on top of the global
 * authentication.
 *
 *   @RequirePermissions(Permission.MASTER_WRITE)
 *   @Post()
 *   create() { ... }
 *
 * PermissionsGuard is an APP_GUARD, so this decorator is the whole opt-in —
 * never @UseGuards. Controller and handler lists MERGE: a controller marked
 * USERS_READ with a handler marked USERS_MANAGE requires both.
 *
 * Check permissions, never `role`. Roles are only named bundles in
 * ROLE_PERMISSIONS, so a new role is an edit to that map and no route changes.
 *
 * Do not combine with @Public(): a permission needs a caller, so the guard
 * answers 401 when there is none rather than letting the route through.
 */
export const RequirePermissions = (...permissions: Permission[]) =>
    applyDecorators(
        SetMetadata(PERMISSIONS_KEY, permissions),
        ApiResponse({
            status: HttpStatus.FORBIDDEN,
            description: `Requires permission: ${permissions.join(', ')}`,
            schema: {
                type: 'object',
                example: { success: false, statusCode: HttpStatus.FORBIDDEN, message: getMessage(MESSAGE_CODE.FORBIDDEN), path: '/api/v1/...' },
            },
        }),
    );
