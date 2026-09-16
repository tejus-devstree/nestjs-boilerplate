import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { AdminUsersController } from './admin-users.controller';

/**
 * Everything under /admin. Every controller is gated with @RequirePermissions.
 *
 * No providers of its own — the logic stays in the owning modules' services.
 * Master-data writes are not here: they sit on the /master controllers beside
 * the reads, gated the same way.
 *
 * AuthModule is imported for TokenService, to end a suspended user's sessions.
 */
@Module({
    imports: [AuthModule, UsersModule],
    controllers: [AdminUsersController],
})
export class AdminModule {}
