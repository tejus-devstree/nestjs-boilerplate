import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { ENTITIES } from './entities';

// CLI data-source, used only by `pnpm migration:*`. The running app configures
// its connection through DatabaseModule instead; both read the same ENTITIES
// list, so they can never drift.
loadEnv();

export const dataSourceOptions = {
    type: 'postgres' as const,
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USER ?? 'app',
    password: process.env.DB_PASSWORD ?? 'app',
    database: process.env.DB_NAME ?? 'app',
    entities: ENTITIES,
    migrations: [`${__dirname}/migrations/*{.ts,.js}`],
    synchronize: false,
};

export default new DataSource(dataSourceOptions);
