import { Column, Index, PrimaryGeneratedColumn } from 'typeorm';
import { MasterStatus } from '../../common/constants/enum';
import { BaseEntity } from './base.entity';

/**
 * Shared shape of every master (lookup) table. A concrete master adds nothing
 * but its table name unless it carries attributes of its own.
 */
export abstract class MasterEntity extends BaseEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    // Partial, so soft-deleting a row does not permanently reserve its name.
    @Index({ unique: true, where: 'deleted_at IS NULL' })
    @Column({ type: 'varchar', length: 120 })
    name: string;

    @Column({ type: 'varchar', length: 20, default: MasterStatus.ACTIVE })
    status: MasterStatus;
}
