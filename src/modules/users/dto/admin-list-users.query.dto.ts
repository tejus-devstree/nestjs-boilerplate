import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { Role, UserStatus } from '../../../common/constants/enum';
import { PaginationQueryDto } from '../../../common/dtos/pagination.query.dto';

export class AdminListUsersQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({ example: 'jane', description: 'Case-insensitive substring of the email or name.' })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
    q?: string;

    @ApiPropertyOptional({ enum: Role })
    @IsOptional()
    @IsEnum(Role)
    role?: Role;

    @ApiPropertyOptional({ enum: UserStatus })
    @IsOptional()
    @IsEnum(UserStatus)
    status?: UserStatus;
}
