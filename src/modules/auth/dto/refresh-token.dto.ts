import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class RefreshTokenDto {
    @ApiProperty({ description: 'The opaque refresh token issued at login.' })
    @IsString()
    @MaxLength(255)
    refreshToken: string;
}
