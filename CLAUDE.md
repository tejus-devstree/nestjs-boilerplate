# CLAUDE.md

Guidance for Claude Code (claude.ai/code) working in this repository.

## What this is

A NestJS API boilerplate: one service, one Postgres database. Auth (email +
password, OTP email verification, refresh rotation, password reset), users,
admin user management, permission-based RBAC, and config-driven master data.

- **Masters are config.** Add an entity extending `MasterEntity`, list it in
  `entities/index.ts` and `MASTER_CRUD_CONFIGS` (`src/modules/master/master.config.ts`),
  generate a migration. Do not hand-write a controller/service for a plain
  lookup table. Full guide, imported below: `docs/master-flow.md`.
- **Admin-only service methods are named `*ForAdmin`** or `setRole`/`setStatus`;
  call them only from a controller gated with `@RequirePermissions`.

## Commands

Node **20.19.0** (`.nvmrc`, `engines: >=20.19.0 <21`) with **pnpm 10**. Do not
bump pnpm to 11 without also moving to Node 22 — pnpm 11 imports `node:sqlite`,
which does not exist before Node 22.13, and fails at start-up.

```sh
nvm use
pnpm install
createdb app          # local Postgres on 5432; see DB_* in .env
pnpm start:dev        # API on the host; migrations run on boot
pnpm format           # prettier --write
pnpm build

pnpm migration:generate src/database/migrations/AddSomething
pnpm migration:run    # migration:show / migration:revert
pnpm user:role you@example.com admin   # grant/remove admin
```

There is no Makefile and **no test suite** — no jest, no spec files, no `test`
script. Do not add tests, and do not assume a test command exists. Verify a
change with `pnpm build`, and by running the endpoint.

`.env` is not generated — copy `.env.example` and edit it. Postgres runs
locally; there is no Docker setup.

## Conventions that are not optional

- **Never commit, push or stage.** Leave every change in the working tree; the
  user reviews and commits manually. No `git commit`, `git push`, `git add`, and
  no amending or rebasing — even when a task feels finished or a skill suggests
  it.
- **Auth is global.** `JwtAuthGuard` is an `APP_GUARD` in `AppModule`. Never
  write `@UseGuards(JwtAuthGuard)`. To open a route, mark it `@Public()` — that
  one decorator skips the guard *and* clears the route's OpenAPI security
  requirement, so the docs cannot drift from what is enforced.
- **Authorization is permissions, not roles.** `PermissionsGuard` is the third
  `APP_GUARD`, after `JwtAuthGuard`. Gate a handler or controller with
  `@RequirePermissions(Permission.X)`; roles map to permissions in
  `ROLE_PERMISSIONS` (`src/common/constants/permission.enum.ts`). Never compare
  `role` in a handler or service, and never combine `@Public()` with
  `@RequirePermissions` (the guard answers 401). The guard reads the role
  `JwtStrategy` just loaded from the DB, never the token claim. Permissions gate cross-user and
  global actions only; a user's own rows stay behind the service ownership
  checks. Only `user` and `admin` exist. First admin:
  `pnpm user:role <email> admin`.
- **Envelope per route.** `@ApiResponseDto(Dto, HttpStatus.X, MESSAGE_CODE.Y)`
  on the handler; return `{ data }` or `{ data, metadata }`. The DTO must mark
  fields `@Expose()` — anything unmarked is stripped, which is what keeps
  `passwordHash` out of responses. Omit the decorator only for raw-JSON routes.
- **Message codes, not strings.** Add a member to `MESSAGE_CODE` and its text to
  the `MESSAGES` map in `src/common/constants/message-code.enum.ts`. Throw codes
  (`throw new AppException(MESSAGE_CODE.X, HttpStatus.Y)`); the filter resolves
  them at the edge.
- **Config in one place.** Read env only in `src/common/config/configuration.ts`,
  and add the key to `env.validation.ts` too. Services use
  `ConfigService.get('section.key')`, never `process.env`.
- **Schema only via migrations.** `synchronize` is off. New entity → add it to
  `src/database/entities/index.ts` → generate a migration.
- **Soft deletes** (`deleted_at`) — see `BaseEntity`. Partial unique indexes are
  written `WHERE deleted_at IS NULL`.
- **Email goes through `MailService`** (`src/modules/mail`), never a provider
  SDK. Drivers: `log` (default, writes to the server log) and `smtp` (nodemailer). Message
  bodies belong to the calling module — see `OtpService.buildEmail()` — while
  the driver only delivers.

## Layout

`src/common/` shared plumbing (incl. `master-crud/`) · `src/database/` entities +
migrations · `src/modules/` features and infrastructure. Full map: **STRUCTURE.md**.

## Master flow

@docs/master-flow.md
