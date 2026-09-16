import { Module } from '@nestjs/common';
import { MasterCrudModule } from '../../common/master-crud/master-crud.module';
import { MASTER_CRUD_CONFIGS } from './master.config';

@Module({
    imports: [MasterCrudModule.register(MASTER_CRUD_CONFIGS)],
    exports: [MasterCrudModule],
})
export class MasterModule {}
