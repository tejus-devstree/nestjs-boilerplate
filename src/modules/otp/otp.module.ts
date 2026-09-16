import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OtpVerification } from '../../database/entities/otp-verification.entity';
import { OtpService } from './otp.service';

// MailService comes from the @Global MailModule, so there is nothing to import
// here and no sender to choose — which driver delivers the code is a
// deployment decision, not this module's business.
@Module({
    imports: [TypeOrmModule.forFeature([OtpVerification]), ConfigModule],
    providers: [OtpService],
    exports: [OtpService],
})
export class OtpModule {}
