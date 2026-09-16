import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../database/entities/user.entity';
import { OtpModule } from '../otp/otp.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
    imports: [TypeOrmModule.forFeature([User]), OtpModule],
    controllers: [UsersController],
    providers: [UsersService],
    // AuthModule needs UsersService for login and for JwtStrategy's per-request
    // account check.
    exports: [UsersService],
})
export class UsersModule {}
