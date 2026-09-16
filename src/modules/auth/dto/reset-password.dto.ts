import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
    @ApiProperty({ description: 'The `token` query parameter from the emailed reset link. Single use.' })
    @IsString()
    @MaxLength(200)
    token: string;

    @ApiProperty({ example: 'a-brand-new-password', minLength: 8, maxLength: 72 })
    @IsString()
    @MinLength(8)
    @MaxLength(72)
    newPassword: string;
}
