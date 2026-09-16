import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/**
 * What registration returns instead of tokens: proof that a code is waiting,
 * and how long the client should wait before offering "resend".
 */
export class OtpChallengeResponseDto {
    @ApiProperty({ example: 'jane@example.com', description: 'Send this back with the code to verify.' })
    @Expose()
    email: string;

    @ApiProperty({ example: 300, description: 'Seconds until the code expires.' })
    @Expose()
    expiresIn: number;

    @ApiProperty({ example: 60, description: 'Seconds before another code may be requested.' })
    @Expose()
    resendAvailableIn: number;
}
