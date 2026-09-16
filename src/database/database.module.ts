import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ENTITIES } from './entities';

/**
 * The one place the runtime connection is configured.
 *
 * `synchronize` is hard-off: schema changes only ever arrive through a
 * migration file, so dev and production get the same DDL in the same order.
 */
@Module({
    imports: [
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                type: 'postgres' as const,
                host: config.get<string>('database.host'),
                port: config.get<number>('database.port'),
                username: config.get<string>('database.username'),
                password: config.get<string>('database.password'),
                database: config.get<string>('database.name'),
                entities: ENTITIES,
                migrations: [`${__dirname}/migrations/*{.ts,.js}`],
                migrationsRun: config.get<boolean>('database.migrationsRun'),
                logging: config.get<boolean>('database.logging'),
                synchronize: false,
            }),
        }),
    ],
})
export class DatabaseModule {}
