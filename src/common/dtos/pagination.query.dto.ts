import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

// Page/limit query params shared by every list endpoint.
export class PaginationQueryDto {
    @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100, default: 20 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;

    get skip(): number {
        return (this.page - 1) * this.limit;
    }
}

export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
}

export interface PaginatedResult<T> {
    data: T[];
    metadata: PaginationMeta;
}

// Wrap a [rows, total] tuple (what TypeORM's findAndCount returns) into the
// { data, metadata } shape the response interceptor understands.
export function paginate<T>(rows: T[], total: number, query: PaginationQueryDto): PaginatedResult<T> {
    const totalPages = query.limit > 0 ? Math.ceil(total / query.limit) : 0;
    return {
        data: rows,
        metadata: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages,
            hasNext: query.page < totalPages,
        },
    };
}
