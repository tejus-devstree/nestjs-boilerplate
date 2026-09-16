import type { MasterCrudConfig } from '../../common/master-crud/master-crud.types';
import { Department } from '../../database/entities';
import { MasterRequestDto, MasterResponseDto } from './dto/master.dto';

/**
 * Every master the API exposes. Adding one here is the whole change: routes,
 * validation, Swagger and permission checks all follow from this list.
 *
 * Per entry, `auth` overrides the default permissions (MASTER_READ for reads,
 * MASTER_WRITE for writes) and `options` the list behaviour — see
 * MasterCrudOptions.
 */
export const MASTER_CRUD_CONFIGS: MasterCrudConfig[] = [
    {
        entity: Department,
        path: 'departments',
        label: 'department',
        requestDto: MasterRequestDto,
        responseDto: MasterResponseDto,
    },
];
