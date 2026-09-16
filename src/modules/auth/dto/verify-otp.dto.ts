import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, MaxLength, ValidateNested } from 'class-validator';
import { DeviceInfoDto } from './device-info.dto';

export class VerifyOtpDto {
    @ApiProperty({ example: 'jane@example.com' })
    @IsEmail()
    @MaxLength(255)
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
    email: string;

    @ApiProperty({ example: '481920', description: 'The code emailed at registration.' })
    @IsString()
    @Length(4, 10)
    // Phone keyboards and paste both like to add spaces.
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, '') : value))
    code: string;

    @ApiPropertyOptional({ type: () => DeviceInfoDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => DeviceInfoDto)
    deviceInfo?: DeviceInfoDto;
}
