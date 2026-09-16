import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { logEndpoints, setupApp } from './common/bootstrap';

async function bootstrap() {
    const app = await NestFactory.create(AppModule, { bufferLogs: false });
    const config = app.get(ConfigService);

    const endpoints = setupApp(app, {
        title: 'Boilerplate',
        description: 'NestJS API boilerplate — auth, users, RBAC and master data.',
        version: '0.0.1',
        globalPrefix: config.get<string>('apiPrefix'),
        // The emailed reset link should be a clean /reset-password?token=…,
        // not /api/v1/reset-password.
        excludePaths: ['reset-password'],
    });

    const port = config.get<number>('port')!;
    await app.listen(port);

    new Logger('Bootstrap').log(`API listening on port ${port} (${config.get<string>('nodeEnv')})`);
    logEndpoints(endpoints, port);
}

void bootstrap();
