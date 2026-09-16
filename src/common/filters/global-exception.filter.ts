import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { getMessage, MESSAGE_CODE } from '../constants/message-code.enum';
import { AppRequest } from '../types/request.types';

// Shapes every error into the same envelope as successful responses:
//   { success, statusCode, message, errors?, path, requestId }
// Unhandled (non-HttpException) errors are logged with their stack and reported
// as a generic 500 — internals never reach the client.
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(GlobalExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const ctx = host.switchToHttp();
        const res = ctx.getResponse<Response>();
        const req = ctx.getRequest<AppRequest>();

        let statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR;
        let message: string | string[] = MESSAGE_CODE.INTERNAL_ERROR;
        let errors: unknown;

        if (exception instanceof HttpException) {
            statusCode = exception.getStatus();
            const body = exception.getResponse();
            if (typeof body === 'string') {
                message = body;
            } else {
                const b = body as { message?: string | string[]; errors?: unknown };
                message = b.message ?? message;
                // class-validator puts field errors in `message` as an array.
                errors = b.errors ?? (Array.isArray(b.message) ? b.message : undefined);
            }
        } else if (exception instanceof Error) {
            this.logger.error(`${req.method} ${req.url} — ${exception.message}`, exception.stack);
        }

        // Resolve message codes (e.g. INVALID_CREDENTIALS) to their registered
        // text. getMessage() returns its input unchanged when it isn't a code,
        // so plain messages pass through untouched.
        const resolved = Array.isArray(message) ? message.map((m) => getMessage(m)).join(', ') : getMessage(message);

        res.status(statusCode).json({
            success: false,
            statusCode,
            message: resolved,
            ...(errors ? { errors } : {}),
            path: req.url,
            ...(req.requestId ? { requestId: req.requestId } : {}),
        });
    }
}
