# Master Flow

Master data means lookup tables such as departments, designations, lead
sources or event types. Each is a named row with a status that other records
point at. You don't write a controller or service for one. You add a config
entry, and `MasterCrudModule` builds the routes, validation, Swagger docs,
permission checks and service when the app starts.

```
src/database/entities/master.entity.ts    abstract MasterEntity (id, name, status, timestamps, deleted_at)
src/database/entities/<name>.entity.ts    one concrete master per table
src/modules/master/master.config.ts       MASTER_CRUD_CONFIGS — the list of registered masters
src/modules/master/dto/master.dto.ts      MasterRequestDto / MasterResponseDto (shared by all masters)
src/common/master-crud/                   the engine — do not edit it to add a master
```

## Add a plain master (name + status only)

**1. Entity:** create `src/database/entities/designation.entity.ts`.

```ts
import { Entity } from 'typeorm';
import { MasterEntity } from './master.entity';

@Entity('designations')
export class Designation extends MasterEntity {}
```

**2. Register the entity:** add it to `src/database/entities/index.ts`, in both
the `ENTITIES` array and the export list.

**3. Config:** add an entry to `MASTER_CRUD_CONFIGS` in
`src/modules/master/master.config.ts`.

```ts
{
    entity: Designation,
    path: 'designations',      // → /api/v1/master/designations
    label: 'designation',      // used in Swagger summaries
    requestDto: MasterRequestDto,
    responseDto: MasterResponseDto,
},
```

**4. Migration:**

```sh
pnpm migration:generate src/database/migrations/AddDesignations
```

Nothing else is needed: no module import, and no change to `AppModule`.

## Routes you get

For each master with path `<path>`, all under `/api/v1/master/<path>`:

| Method | Route          | Permission (default) | Returns                                    |
| ------ | -------------- | -------------------- | ------------------------------------------ |
| GET    | `/`            | `MASTER_READ`        | paginated list: `{ data: [...], metadata }` |
| GET    | `/options`     | `MASTER_READ`        | active rows only, `[{ id, name }]`, for dropdowns |
| GET    | `/:id`         | `MASTER_READ`        | one row                                    |
| POST   | `/`            | `MASTER_WRITE`       | 201, created row                           |
| PATCH  | `/:id`         | `MASTER_WRITE`       | updated row (body is a partial of `requestDto`) |
| DELETE | `/:id`         | `MASTER_WRITE`       | `{ ok: true }`, soft delete                |
| POST   | `/:id/restore` | `MASTER_WRITE`       | restored row; only exists when `softDelete` is on |

`MASTER_READ` is granted to every user. `MASTER_WRITE` is admin-only. Both are
set in `ROLE_PERMISSIONS`.

Query parameters for the list route:

- `page`, `limit`: default 1 and 20; `limit` can be at most 100.
- `search`: case-insensitive `ILIKE` over the `searchable` columns.
- `sortBy`: must be in `sortable`, otherwise 400.
- `sortOrder`: `ASC` or `DESC`.
- One equality filter per `filterable` column, e.g. `?status=active`.

Errors use the standard envelope:

| Case | Status |
|---|---|
| Unknown body field or query parameter | 400 |
| Bad UUID | 400 |
| Missing row | 404 (`MASTER_NOT_FOUND`) |
| Duplicate live name | 409 (`MASTER_ALREADY_EXISTS`) |

## Options (per config entry)

```ts
{
    entity: Designation,
    path: 'designations',
    requestDto: MasterRequestDto,
    responseDto: MasterResponseDto,
    auth: {                                  // optional; defaults shown
        view: Permission.MASTER_READ,
        create: Permission.MASTER_WRITE,
        update: Permission.MASTER_WRITE,
        delete: Permission.MASTER_WRITE,
    },
    options: {                               // optional; each key merges over the default
        pagination: true,                    // false → list returns every row, no metadata
        searchable: ['name'],
        sortable: ['name', 'createdAt', 'updatedAt'],
        filterable: ['status'],
        softDelete: true,                    // false → hard delete, no /restore route
        defaultSort: { field: 'name', direction: 'ASC' },
    },
}
```

- The strings in `options` are **entity property names** (`createdAt`), not
  column names (`created_at`).
- At startup, each field is checked against the entity. A typo stops the app
  from booting instead of failing on the first request. `defaultSort.field`
  must also be in `sortable`.
- An override **replaces** that option's default array; it does not add to it.
  To keep `status` filtering while adding a column, write
  `filterable: ['status', 'isDefault']`.
- A `filterable` column other than `status` is validated as a string. Postgres
  casts it for the comparison, so `?isDefault=true` works on a boolean column.
- To use a stricter permission, add it to the `Permission` enum and to
  `ROLE_PERMISSIONS`, then name it in `auth`. Never check `role` directly.

## A master with extra columns

**1. Entity:** add the columns.

```ts
import { Column, Entity } from 'typeorm';
import { MasterEntity } from './master.entity';

@Entity('lead_statuses')
export class LeadStatus extends MasterEntity {
    @Column({ name: 'is_won', type: 'boolean', default: false })
    isWon: boolean;

    @Column({ name: 'sort_order', type: 'int', default: 0 })
    sortOrder: number;
}
```

**2. DTOs:** extend the shared ones, e.g. in
`src/modules/master/dto/lead-status.dto.ts`.

```ts
export class LeadStatusRequestDto extends MasterRequestDto {
    @ApiPropertyOptional({ default: false })
    @IsOptional()
    @IsBoolean()
    isWon?: boolean;

    @ApiPropertyOptional({ default: 0 })
    @IsOptional()
    @IsInt()
    @Min(0)
    sortOrder?: number;
}

export class LeadStatusResponseDto extends MasterResponseDto {
    @ApiProperty() @Expose() isWon: boolean;
    @ApiProperty() @Expose() sortOrder: number;
}
```

**3. Config:** name the DTOs, and add any new columns to the options.

```ts
{
    entity: LeadStatus,
    path: 'lead-statuses',
    label: 'lead status',
    requestDto: LeadStatusRequestDto,
    responseDto: LeadStatusResponseDto,
    options: {
        sortable: ['name', 'sortOrder', 'createdAt', 'updatedAt'],
        defaultSort: { field: 'sortOrder', direction: 'ASC' },
    },
}
```

Every response field needs `@Expose()`. Unmarked fields are dropped from the
response. If PATCH needs a different shape from `PartialType(requestDto)`, pass
`updateDto`.

## Pointing a feature record at a master

Store the foreign key on the feature entity. Use `ON DELETE SET NULL`, or
`RESTRICT` when the row can't exist without the master:

```ts
@Column({ name: 'department_id', type: 'uuid', nullable: true })
departmentId: string | null;

@ManyToOne(() => Department, { onDelete: 'SET NULL', nullable: true })
@JoinColumn({ name: 'department_id' })
department: Department | null;
```

Deletes are soft, so the foreign key cascade never fires. A deleted or inactive
master row stays attached to existing records. Check this when **writing** a
record: use the master's service to reject an unknown or inactive id.

```ts
// feature.module.ts
imports: [MasterModule],

// feature.service.ts
constructor(
    @Inject(getMasterCrudServiceToken(Department))
    private readonly departments: MasterCrudService<Department>,
) {}

const department = await this.departments.findOne(dto.departmentId); // 404 if missing or deleted
if (department.status !== MasterStatus.ACTIVE) throw new AppException(MESSAGE_CODE.BAD_REQUEST, HttpStatus.BAD_REQUEST);
```

The service exposes `findAll`, `findActiveOptions`, `findOne`, `create`,
`update`, `remove` and `restore`.

## Seeding rows

Seed rows in a migration, never at boot:

```ts
await queryRunner.query(`INSERT INTO "designations" ("name") VALUES ('Manager'), ('Engineer')`);
```

## When NOT to use it

Use a normal module (`<name>.module.ts`, `.service.ts`, `.controller.ts`,
`dto/`) when the table:

- is owned by a user rather than global, or
- has rules beyond "unique name + status" (a hierarchy, parent/child delete
  checks), or
- needs routes other than the standard CRUD set.

## Rules

- Do not edit `src/common/master-crud/` to add a master. If a master needs
  something the engine lacks, add a general option to it rather than a special
  case for that master.
- The generated controller passes an explicit `expectedType` to each
  `ValidationPipe`. The params are typed `object`, so the global pipe skips
  them, and removing `expectedType` silently turns off all validation on these
  routes.
- `/options` is declared before `/:id` on purpose, so that `options` is never
  read as an id. Keep that order.
- Names are unique among live rows only (a partial index
  `WHERE deleted_at IS NULL`). A deleted name can be reused. Restoring a row
  whose name has since been taken returns 409.
