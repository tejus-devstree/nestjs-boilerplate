import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { Role } from '../../../common/constants/enum';

export class UpdateUserRoleDto {
    @ApiProperty({ enum: Role, example: Role.ADMIN })
    @IsEnum(Role)
    role: Role;
}
