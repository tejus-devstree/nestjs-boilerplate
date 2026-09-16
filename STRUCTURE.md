# Project Structure

Shared plumbing in `common/`, persistence in `database/`, everything else as a
feature or infrastructure module under `modules/`.

```
src
├── main.ts                     # create app, setupApp(), listen
├── app.module.ts               # module wiring + the three global guards
├── common/                     # shared plumbing, no domain logic
│   ├── bootstrap.ts            #   setupApp(): prefix, CORS, pipes, filter, docs
│   ├── config/                 #   configuration.ts + env.validation.ts (Joi)
│   ├── constants/              #   enum.ts, permission.enum.ts, message-code.enum.ts, ...
│   ├── decorators/             #   @Public, @RequirePermissions, @CurrentUser, @ApiResponseDto
│   ├── dtos/                   #   envelope, pagination, shared response DTOs
│   ├── exceptions/             #   AppException (throw a message code)
│   ├── filters/                #   GlobalExceptionFilter
│   ├── interceptors/           #   response envelope + request logging
│   ├── master-crud/            #   generic master CRUD engine (module/controller/service factories)
│   ├── middleware/             #   request id
│   ├── types/                  #   AppRequest
│   └── utils/                  #   password, ttl
├── database/
│   ├── database.module.ts      #   runtime connection (synchronize: false)
│   ├── data-source.ts          #   CLI connection for `pnpm migration:*`
│   ├── entities/               #   base, master (abstract), user, session, otp, department + index.ts
│   └── migrations/
├── scripts/set-role.ts         # pnpm user:role
└── modules/
    ├── auth/                   # register, OTP verify, login, refresh, logout, reset/change password
    ├── users/                  # /users/me
    ├── admin/                  # /admin/users (list, role, status)
    ├── master/                 # master.config.ts — the list of registered masters
    ├── otp/                    # emailed one-time codes and reset links
    ├── mail/                   # MailService + log/smtp drivers (@Global)
    └── health/                 # /health_check
```

## Decisions worth knowing

**Authentication is on by default.** `JwtAuthGuard` is an `APP_GUARD`;
`@Public()` is the only way out.

**Authorization is permissions, not roles.** `PermissionsGuard` is the third
`APP_GUARD`; `@RequirePermissions(Permission.X)` opts in. Roles are bundles in
`ROLE_PERMISSIONS`. The guard reads the role `JwtStrategy` just loaded from the
DB, so a demotion applies on the next request.

**Every route returns the same envelope.** `@ApiResponseDto(Dto, status, code)`
sets status, serializes through the DTO (`@Expose()`-only) and documents it.

**Messages are codes, not strings.** Throw `MESSAGE_CODE.X`; the edge resolves text.

**Config is read in exactly one file** and validated at boot.

**Schema changes are migrations.** `synchronize` is off.

**Deletes are soft** (`deleted_at`).

## Master data

Masters are config, not code. `MASTER_CRUD_CONFIGS` lists entity, path and
DTOs; `MasterCrudModule.register()` builds one controller and one service per
entry at boot. Per entry:

- `auth` — defaults to `MASTER_READ` for reads (every user has it) and
  `MASTER_WRITE` for writes (admin).
- `options` — `pagination`, `searchable`, `sortable`, `filterable`,
  `softDelete`, `defaultSort`. Column names are checked against the entity at
  boot, so a typo fails startup rather than the first request.
- Name is unique among live rows (partial index); a duplicate is 409.
- `status: inactive` rows stay readable but drop out of `/options`.
- Services are exported under `getMasterCrudServiceToken(Entity)` for reuse.
