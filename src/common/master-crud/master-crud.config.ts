import { PartialType } from '@nestjs/swagger';
import type { EntityMetadata } from 'typeorm';
import { Permission } from '../constants/permission.enum';
import type { MasterCrudConfig, ResolvedMasterCrudConfig } from './master-crud.types';

const DEFAULT_OPTIONS = {
    pagination: true,
    searchable: ['name'],
    sortable: ['name', 'createdAt', 'updatedAt'],
    filterable: ['status'],
    softDelete: true,
    defaultSort: { field: 'name', direction: 'ASC' as const },
};

const DEFAULT_AUTH = {
    view: Permission.MASTER_READ,
    create: Permission.MASTER_WRITE,
    update: Permission.MASTER_WRITE,
    delete: Permission.MASTER_WRITE,
};

export const resolveMasterCrudConfig = (config: MasterCrudConfig): ResolvedMasterCrudConfig => ({
    ...config,
    label: config.label ?? config.path,
    // A PATCH must not demand the fields it is not changing, so the update body
    // defaults to a partial of the create body rather than reusing it as-is.
    updateDto: config.updateDto ?? PartialType(config.requestDto),
    auth: config.auth ?? DEFAULT_AUTH,
    options: { ...DEFAULT_OPTIONS, ...config.options },
});

/**
 * Fails at boot if a config names a column the entity does not have — a typo in
 * `sortable` would otherwise surface as a 500 the first time someone sorts by it.
 */
export const assertConfigMatchesEntity = (config: ResolvedMasterCrudConfig, metadata: EntityMetadata): void => {
    const columns = new Set(metadata.columns.map((column) => column.propertyName));
    const { searchable, sortable, filterable, defaultSort } = config.options;

    const unknownFields = [
        ...searchable.map((field) => ['searchable', field] as const),
        ...sortable.map((field) => ['sortable', field] as const),
        ...filterable.map((field) => ['filterable', field] as const),
        ['defaultSort.field', defaultSort.field] as const,
    ].filter(([, field]) => !columns.has(field));

    if (unknownFields.length) {
        const details = unknownFields.map(([option, field]) => `${option}: "${field}"`).join(', ');
        throw new Error(`MasterCrudModule config for "${config.path}" references columns missing from ${metadata.name}: ${details}`);
    }

    if (!sortable.includes(defaultSort.field)) {
        throw new Error(`MasterCrudModule config for "${config.path}" sorts by "${defaultSort.field}" by default, which is not in its sortable list`);
    }
};
