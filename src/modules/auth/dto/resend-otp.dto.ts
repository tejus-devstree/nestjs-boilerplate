import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

export class ResendOtpDto {
    @ApiProperty({ example: 'jane@example.com' })
    @IsEmail()
    @MaxLength(255)
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
    email: string;
}
