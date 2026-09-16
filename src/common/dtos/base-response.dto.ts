import { ApiProperty } from '@nestjs/swagger';

// Uniform envelope every endpoint returns.
export class BaseResponseDto<T = unknown> {
    @ApiProperty({ example: true })
    success: boolean;

    @ApiProperty({ example: 200 })
    statusCode: number;

    @ApiProperty({ example: 'Success.' })
    message: string;

    @ApiProperty({ required: false })
    data?: T;

    @ApiProperty({ required: false, description: 'Present on paginated responses.' })
    metadata?: Record<string, unknown>;
}
