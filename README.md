# NestJS Boilerplate

One NestJS service, one Postgres database. Built from the `bucket-backend`
structure with its domain removed; the master-data flow comes from
`eggwhitescatering-crm-backend` (config-driven generic CRUD).

Includes: auth (register → email OTP → tokens, login, refresh rotation,
logout, forgot/reset password, change password), `/users/me`, admin user
management, permission-based RBAC, master data, health check, Swagger
(`/docs`), Scalar (`/reference`), OpenAPI JSON (`/openapi.json`).

## Run

```sh
nvm use && pnpm install
cp .env.example .env
createdb app                # local Postgres; adjust DB_* in .env
pnpm start:dev              # migrations run on boot
pnpm user:role you@example.com admin
```

Set `OTP_STATIC_CODE=123456` in `.env` for local signup without reading the mail log.

## Add a master

1. `src/database/entities/<name>.entity.ts` — `@Entity('<table>') class X extends MasterEntity {}`
2. Add it to `src/database/entities/index.ts`
3. Add an entry to `MASTER_CRUD_CONFIGS` in `src/modules/master/master.config.ts`
4. `pnpm migration:generate src/database/migrations/AddX`

You get `GET/POST /master/<path>`, `GET /master/<path>/options`,
`GET/PATCH/DELETE /master/<path>/:id` and `POST /master/<path>/:id/restore`,
with search, sort/filter whitelists, pagination and permission checks. Full guide: `docs/master-flow.md`. Extra
columns: extend `MasterRequestDto`/`MasterResponseDto` and name them in the config.
