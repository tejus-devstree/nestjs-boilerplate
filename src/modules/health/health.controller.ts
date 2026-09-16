import { Controller, Get } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public } from '../../common/decorators/public.decorator';

/**
 * Liveness/readiness probe for the gateway and any uptime monitor.
 *
 * Served at `/health_check` — outside the API prefix (see bootstrap's
 * `exclude`), outside auth (@Public()), and outside the response envelope (no
 * @ApiResponseDto), because probes want a flat body and a status code.
 */
@Controller()
export class HealthController {
    constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

    @Public()
    @Get('health_check')
    @ApiExcludeEndpoint()
    async health() {
        let database = 'down';
        try {
            await this.dataSource.query('SELECT 1');
            database = 'up';
        } catch {
            // Reported in the body; the process itself is still alive, so this
            // stays a 200 and the monitor decides what to do about it.
        }

        return { status: database === 'up' ? 'ok' : 'degraded', database, uptime: Math.round(process.uptime()) };
    }
}
