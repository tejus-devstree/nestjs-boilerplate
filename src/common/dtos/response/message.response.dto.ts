import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

// For endpoints whose whole answer is "it worked" — the envelope's `message`
// carries the wording, this just keeps the payload shape documented.
export class MessageResponseDto {
    @ApiProperty({ example: true })
    @Expose()
    ok: boolean;
}
