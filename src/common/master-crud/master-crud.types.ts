import type { Type } from '@nestjs/common';
import type { Permission } from '../constants/permission.enum';
import type { MasterEntity } from '../../database/entities/master.entity';

export const SORT_DIRECTIONS = ['ASC', 'DESC'] as const;

export type SortDirection = (typeof SORT_DIRECTIONS)[number];

/** Permission required for each action on a master resource. */
export interface MasterCrudAuth {
    view: Permission;
    create: Permission;
    update: Permission;
    delete: Permission;
}

export interface MasterCrudSort {
    field: string;
    direction: SortDirection;
}

export interface MasterCrudOptions {
    /** Paginate the list endpoint. Disable only for genuinely small tables. */
    pagination?: boolean;
    /** Columns the `search` term matches against, case-insensitively. */
    searchable?: string[];
    /** Columns accepted by `sortBy`. Anything else is rejected. */
    sortable?: string[];
    /** Columns accepted as equality filters, e.g. `?status=active`. */
    filterable?: string[];
    softDelete?: boolean;
    defaultSort?: MasterCrudSort;
}

export interface MasterCrudConfig<T extends MasterEntity = MasterEntity> {
    entity: Type<T>;
    /** Route segment under /master and Swagger tag, e.g. `departments`. */
    path: string;
    requestDto: Type<object>;
    /** Body of a PATCH. Defaults to a partial of `requestDto`. */
    updateDto?: Type<object>;
    responseDto: Type<object>;
    /** Defaults to MASTER_READ for reads and MASTER_WRITE for writes. */
    auth?: MasterCrudAuth;
    options?: MasterCrudOptions;
    /** Human label used in Swagger summaries. Defaults to `path`. */
    label?: string;
}

export interface ResolvedMasterCrudConfig<T extends MasterEntity = MasterEntity> extends MasterCrudConfig<T> {
    label: string;
    updateDto: Type<object>;
    auth: MasterCrudAuth;
    options: Required<MasterCrudOptions>;
}

/** Shape the generated controller hands to the service after validation. */
export interface MasterListQuery {
    page: number;
    limit: number;
    skip: number;
    search?: string;
    sortBy?: string;
    sortOrder?: SortDirection;
    [filter: string]: unknown;
}
