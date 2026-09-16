import { HttpStatus, type Type } from '@nestjs/common';
import { Brackets, QueryFailedError, type DeepPartial, type Repository, type SelectQueryBuilder } from 'typeorm';
import { MasterStatus } from '../constants/enum';
import { MESSAGE_CODE } from '../constants/message-code.enum';
import { paginate, type PaginatedResult } from '../dtos/pagination.query.dto';
import { AppException } from '../exceptions/app.exception';
import type { MasterEntity } from '../../database/entities/master.entity';
import { assertConfigMatchesEntity } from './master-crud.config';
import type { MasterListQuery, ResolvedMasterCrudConfig } from './master-crud.types';

const ALIAS = 'master';

/** One service instance per registered entity, addressed by its own token. */
export const getMasterCrudServiceToken = (entity: Type<MasterEntity>): string => `MASTER_CRUD_SERVICE:${entity.name}`;

const isUniqueViolation = (error: unknown): boolean => error instanceof QueryFailedError && (error as QueryFailedError & { code?: string }).code === '23505';

/**
 * Data access shared by every master resource. One instance per registered
 * entity, built by MasterCrudModule with that entity's repository.
 *
 * Inject it elsewhere with `@Inject(getMasterCrudServiceToken(Department))` —
 * e.g. to refuse a record pointing at an inactive department.
 */
export class MasterCrudService<T extends MasterEntity> {
    constructor(
        private readonly repository: Repository<T>,
        private readonly config: ResolvedMasterCrudConfig<T>,
    ) {
        assertConfigMatchesEntity(config, repository.metadata);
    }

    async findAll(query: MasterListQuery): Promise<PaginatedResult<T> | { data: T[] }> {
        const { pagination, defaultSort } = this.config.options;
        const builder = this.repository.createQueryBuilder(ALIAS);

        this.applySearch(builder, query.search);
        this.applyFilters(builder, query);
        builder.orderBy(`${ALIAS}.${query.sortBy ?? defaultSort.field}`, query.sortOrder ?? defaultSort.direction);

        if (!pagination) return { data: await builder.getMany() };

        // offset/limit, not skip/take — see CLAUDE.md. The query is flat, so
        // plain OFFSET/LIMIT is correct.
        const [rows, total] = await builder.offset(query.skip).limit(query.limit).getManyAndCount();
        return paginate(rows, total, query);
    }

    /** Active rows only, for pickers that must not offer retired entries. */
    findActiveOptions(): Promise<T[]> {
        const { defaultSort } = this.config.options;
        return this.repository
            .createQueryBuilder(ALIAS)
            .select([`${ALIAS}.id`, `${ALIAS}.name`])
            .where(`${ALIAS}.status = :status`, { status: MasterStatus.ACTIVE })
            .orderBy(`${ALIAS}.${defaultSort.field}`, defaultSort.direction)
            .getMany();
    }

    async findOne(id: string): Promise<T> {
        const entity = await this.repository.findOneBy({ id } as never);
        if (!entity) throw new AppException(MESSAGE_CODE.MASTER_NOT_FOUND, HttpStatus.NOT_FOUND);
        return entity;
    }

    create(dto: object): Promise<T> {
        return this.saveOrConflict(this.repository.create(dto as DeepPartial<T>));
    }

    async update(id: string, dto: object): Promise<T> {
        const entity = await this.findOne(id);
        return this.saveOrConflict(this.repository.merge(entity, dto as DeepPartial<T>));
    }

    async remove(id: string): Promise<void> {
        await this.findOne(id);
        if (this.config.options.softDelete) await this.repository.softDelete(id);
        else await this.repository.delete(id);
    }

    async restore(id: string): Promise<T> {
        const row = await this.repository.findOne({ where: { id } as never, withDeleted: true });
        if (!row?.deletedAt) throw new AppException(MESSAGE_CODE.MASTER_NOT_FOUND, HttpStatus.NOT_FOUND);

        // A live row may have taken the name since this one was deleted.
        try {
            await this.repository.restore(id);
        } catch (error) {
            if (isUniqueViolation(error)) throw new AppException(MESSAGE_CODE.MASTER_ALREADY_EXISTS, HttpStatus.CONFLICT);
            throw error;
        }
        return this.findOne(id);
    }

    // The partial unique index on name is the real guard; this only turns its
    // violation into a 409 instead of a 500.
    private async saveOrConflict(entity: T): Promise<T> {
        try {
            return await this.repository.save(entity);
        } catch (error) {
            if (isUniqueViolation(error)) throw new AppException(MESSAGE_CODE.MASTER_ALREADY_EXISTS, HttpStatus.CONFLICT);
            throw error;
        }
    }

    private applySearch(builder: SelectQueryBuilder<T>, search?: string): void {
        const { searchable } = this.config.options;
        if (!search || !searchable.length) return;

        builder.andWhere(
            new Brackets((where) => {
                searchable.forEach((field) => where.orWhere(`${ALIAS}.${field} ILIKE :search`, { search: `%${search}%` }));
            }),
        );
    }

    /**
     * Only whitelisted keys reach the query, and values are bound as parameters —
     * a query string must never be able to shape SQL.
     */
    private applyFilters(builder: SelectQueryBuilder<T>, query: MasterListQuery): void {
        this.config.options.filterable.forEach((field) => {
            const value = query[field];
            if (value !== undefined && value !== null && value !== '') {
                builder.andWhere(`${ALIAS}.${field} = :${field}`, { [field]: value });
            }
        });
    }
}
