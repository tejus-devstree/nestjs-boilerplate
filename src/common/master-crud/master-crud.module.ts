import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { MasterEntity } from '../../database/entities/master.entity';
import { resolveMasterCrudConfig } from './master-crud.config';
import { createMasterCrudController } from './master-crud.controller';
import { getMasterCrudServiceToken, MasterCrudService } from './master-crud.service';
import type { MasterCrudConfig, ResolvedMasterCrudConfig } from './master-crud.types';

const createServiceProvider = (config: ResolvedMasterCrudConfig): Provider => ({
    provide: getMasterCrudServiceToken(config.entity),
    useFactory: (dataSource: DataSource) => new MasterCrudService(dataSource.getRepository<MasterEntity>(config.entity), config),
    inject: [DataSource],
});

/**
 * Turns a list of master definitions into fully wired CRUD endpoints — one
 * controller and one service instance per entity, no per-resource files.
 *
 * Registered services are exported under their entity token, so feature
 * modules can reuse them.
 */
@Module({})
export class MasterCrudModule {
    static register(configs: MasterCrudConfig[]): DynamicModule {
        const resolved = configs.map(resolveMasterCrudConfig);

        return {
            module: MasterCrudModule,
            imports: [TypeOrmModule.forFeature(resolved.map((config) => config.entity))],
            controllers: resolved.map(createMasterCrudController),
            providers: resolved.map(createServiceProvider),
            exports: resolved.map((config) => getMasterCrudServiceToken(config.entity)),
        };
    }
}
