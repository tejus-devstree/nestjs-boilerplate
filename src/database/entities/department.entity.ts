import { Entity } from 'typeorm';
import { MasterEntity } from './master.entity';

// Example master. Copy this file, add it to entities/index.ts and to
// MASTER_CRUD_CONFIGS, generate a migration — that is the whole feature.
@Entity('departments')
export class Department extends MasterEntity {}
