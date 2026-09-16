import { CreateDateColumn, DeleteDateColumn, UpdateDateColumn } from 'typeorm';

/**
 * Timestamps every table carries. Deletes are soft (`deleted_at`), so a removed
 * row stays referenceable — TypeORM's find* excludes soft-deleted rows
 * automatically.
 */
export abstract class BaseEntity {
    @CreateDateColumn({ type: 'timestamptz', name: 'created_at', default: () => 'now()' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at', default: () => 'now()' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamptz', name: 'deleted_at', nullable: true })
    deletedAt: Date | null;
}
