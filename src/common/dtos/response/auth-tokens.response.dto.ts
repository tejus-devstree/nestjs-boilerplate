import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { UserProfileResponseDto } from './user-profile.response.dto';

export class AuthTokensResponseDto {
    @ApiProperty({ description: 'Bearer token for the Authorization header.' })
    @Expose()
    accessToken: string;

    @ApiProperty({ description: 'Opaque token; exchange it at /auth/refresh. Not a JWT.' })
    @Expose()
    refreshToken: string;

    @ApiProperty({ example: 900, description: 'Access token lifetime in seconds.' })
    @Expose()
    expiresIn: number;

    @ApiProperty({ type: () => UserProfileResponseDto })
    @Expose()
    @Type(() => UserProfileResponseDto)
    user: UserProfileResponseDto;
}
