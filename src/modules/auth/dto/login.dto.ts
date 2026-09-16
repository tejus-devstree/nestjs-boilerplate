import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { DeviceInfoDto } from './device-info.dto';

// Email + password is the only login method. Social/OTP would each add a
// strategy here; nothing else in the stack would change.
export class LoginDto {
    @ApiProperty({ example: 'jane@example.com' })
    @IsEmail()
    @MaxLength(255)
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
    email: string;

    @ApiProperty({ example: 'correct-horse-battery' })
    @IsString()
    @MaxLength(72)
    password: string;

    @ApiPropertyOptional({ type: () => DeviceInfoDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => DeviceInfoDto)
    deviceInfo?: DeviceInfoDto;
}
