import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import configuration from './common/config/configuration';
import { validationSchema } from './common/config/env.validation';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { DatabaseModule } from './database/database.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from './modules/auth/guards/permissions.guard';
import { HealthModule } from './modules/health/health.module';
import { MailModule } from './modules/mail/mail.module';
import { MasterModule } from './modules/master/master.module';
import { OtpModule } from './modules/otp/otp.module';
import { UsersModule } from './modules/users/users.module';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, load: [configuration], validationSchema }),
        ThrottlerModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => [{ ttl: config.get<number>('throttle.ttl')!, limit: config.get<number>('throttle.limit')! }],
        }),
        DatabaseModule,
        // Infrastructure seam — @Global, so feature modules just inject.
        MailModule,
        // Feature modules
        HealthModule,
        OtpModule,
        AuthModule,
        UsersModule,
        MasterModule,
        AdminModule,
    ],
    providers: [
        // Rate limiting first, so a flood is rejected before it costs a token
        // verification and a user lookup.
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        // THE authentication decision for the whole app: every route requires a
        // valid bearer token unless it carries @Public(). Nothing needs
        // @UseGuards(JwtAuthGuard) — adding a controller without thinking about
        // auth fails closed, which is the point.
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        // THE authorization decision: a route marked @RequirePermissions needs
        // those permissions on the caller's role. Must stay after JwtAuthGuard,
        // which is what puts the caller on the request.
        { provide: APP_GUARD, useClass: PermissionsGuard },
    ],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
        // '{*path}' is the path-to-regexp v8 spelling of "every route" that
        // Nest 11 wants; the older '*' still works but logs a deprecation
        // warning on every boot.
        consumer.apply(RequestIdMiddleware).forRoutes('{*path}');
    }
}
