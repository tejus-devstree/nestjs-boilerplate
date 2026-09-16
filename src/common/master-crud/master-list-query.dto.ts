import type { Type } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { MasterStatus } from '../constants/enum';
import { PaginationQueryDto } from '../dtos/pagination.query.dto';
import { SORT_DIRECTIONS, type MasterListQuery, type ResolvedMasterCrudConfig } from './master-crud.types';

/**
 * Builds the list query DTO for one master, so `sortBy` and the filter keys are
 * validated against that resource's own whitelist and documented in Swagger.
 * Decorators are applied imperatively because the shape is only known at
 * registration time.
 */
export const createMasterListQueryDto = (config: ResolvedMasterCrudConfig): Type<MasterListQuery> => {
    const { sortable, filterable, defaultSort } = config.options;

    class MasterListQueryDto extends PaginationQueryDto {}

    const prototype = MasterListQueryDto.prototype as object;

    ApiPropertyOptional({ description: 'Case-insensitive substring match.' })(prototype, 'search');
    Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))(prototype, 'search');
    IsString()(prototype, 'search');
    MaxLength(255)(prototype, 'search');
    IsOptional()(prototype, 'search');

    ApiPropertyOptional({ enum: sortable, default: defaultSort.field })(prototype, 'sortBy');
    IsIn(sortable)(prototype, 'sortBy');
    IsOptional()(prototype, 'sortBy');

    ApiPropertyOptional({ enum: SORT_DIRECTIONS, default: defaultSort.direction })(prototype, 'sortOrder');
    IsIn(SORT_DIRECTIONS)(prototype, 'sortOrder');
    IsOptional()(prototype, 'sortOrder');

    filterable.forEach((field) => {
        if (field === 'status') {
            ApiPropertyOptional({ enum: MasterStatus })(prototype, field);
            IsEnum(MasterStatus)(prototype, field);
        } else {
            ApiPropertyOptional()(prototype, field);
            IsString()(prototype, field);
            MaxLength(255)(prototype, field);
        }
        IsOptional()(prototype, field);
    });

    Object.defineProperty(MasterListQueryDto, 'name', { value: `${config.entity.name}ListQueryDto` });

    return MasterListQueryDto as unknown as Type<MasterListQuery>;
};
