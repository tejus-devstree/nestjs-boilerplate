import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { MasterStatus } from '../../../common/constants/enum';

/**
 * Request and response shapes shared by every master. Masters differ only in
 * their table, so one pair of DTOs covers all of them; a master that grows its
 * own columns extends these and names its DTOs in MASTER_CRUD_CONFIGS.
 */
export class MasterRequestDto {
    @ApiProperty({ maxLength: 120, example: 'Engineering' })
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @IsNotEmpty()
    @MaxLength(120)
    name: string;

    @ApiPropertyOptional({ enum: MasterStatus, default: MasterStatus.ACTIVE })
    @IsOptional()
    @IsEnum(MasterStatus)
    status?: MasterStatus;
}

export class MasterResponseDto {
    @ApiProperty({ format: 'uuid' })
    @Expose()
    id: string;

    @ApiProperty()
    @Expose()
    name: string;

    @ApiProperty({ enum: MasterStatus })
    @Expose()
    status: MasterStatus;

    @ApiProperty()
    @Expose()
    createdAt: Date;

    @ApiProperty()
    @Expose()
    updatedAt: Date;
}
