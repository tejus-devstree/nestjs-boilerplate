import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/** Minimal shape dropdowns need: no timestamps, no status, no payload bloat. */
export class MasterOptionDto {
    @ApiProperty({ format: 'uuid' })
    @Expose()
    id: string;

    @ApiProperty()
    @Expose()
    name: string;
}
