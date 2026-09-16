import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class LogoutDto {
    @ApiPropertyOptional({ description: 'Ends just this session. Omit to end every session for the user.' })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    refreshToken?: string;
}
