import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from '../../database/entities/session.entity';
import { OtpModule } from '../otp/otp.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TokenService } from './services/token.service';
import { ResetPasswordPageController } from './pages/reset-password.controller';
import { JwtStrategy } from './strategies/jwt.strategy';

/**
 * Exports JwtAuthGuard because AppModule binds it as the global APP_GUARD —
 * the guard's DI (Reflector, and Passport's strategy registry) has to resolve
 * from this module's context.
 */
@Module({
    imports: [
        ConfigModule,
        PassportModule,
        UsersModule,
        OtpModule,
        TypeOrmModule.forFeature([Session]),
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({ secret: config.get<string>('jwt.secret') }),
        }),
    ],
    controllers: [AuthController, ResetPasswordPageController],
    providers: [AuthService, TokenService, JwtStrategy, JwtAuthGuard],
    exports: [JwtAuthGuard, TokenService],
})
export class AuthModule {}
