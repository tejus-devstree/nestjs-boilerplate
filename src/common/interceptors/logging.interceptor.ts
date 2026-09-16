import { CallHandler, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Response } from 'express';
import { Observable, tap } from 'rxjs';
import { AppRequest } from '../types/request.types';

// One line per request: method, path, status, duration, user and request id.
// Registered app-wide in bootstrap(), so nothing per-controller is needed.
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
    private readonly logger = new Logger('HTTP');

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        if (context.getType() !== 'http') return next.handle();

        const http = context.switchToHttp();
        const req = http.getRequest<AppRequest>();
        const startedAt = Date.now();

        return next.handle().pipe(
            tap({
                next: () => this.log(req, http.getResponse<Response>().statusCode, startedAt),
                // The exception filter owns the error body; here we only need
                // the timing line, with the status the filter is about to send.
                error: (error: unknown) => this.log(req, error instanceof HttpException ? error.getStatus() : 500, startedAt),
            }),
        );
    }

    private log(req: AppRequest, statusCode: number, startedAt: number): void {
        const ms = Date.now() - startedAt;
        const requestId = req.requestId ? ` id=${req.requestId}` : '';
        const userId = req.user?.userId ? ` user=${req.user.userId}` : '';
        this.logger.log(`${req.method} ${req.originalUrl} ${statusCode} ${ms}ms${userId}${requestId}`);
    }
}
