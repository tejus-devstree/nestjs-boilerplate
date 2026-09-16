import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { UserStatus } from '../../../common/constants/enum';

export class UpdateUserStatusDto {
    @ApiProperty({ enum: UserStatus, example: UserStatus.SUSPENDED, description: 'Anything but `active` logs the account out of every device.' })
    @IsEnum(UserStatus)
    status: UserStatus;
}
