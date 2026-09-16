import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { UserProfileResponseDto } from '../../../common/dtos/response/user-profile.response.dto';

/** The profile plus the account bookkeeping an admin list needs. */
export class AdminUserResponseDto extends UserProfileResponseDto {
    @ApiProperty({ nullable: true })
    @Expose()
    lastLoginAt: Date | null;

    @ApiProperty({ nullable: true })
    @Expose()
    termsAcceptedAt: Date | null;

    @ApiProperty()
    @Expose()
    updatedAt: Date;
}
