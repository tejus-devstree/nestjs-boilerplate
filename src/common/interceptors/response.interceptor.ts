import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { getMessage, MESSAGE_CODE } from '../constants/message-code.enum';

// What a handler may return: a bare value, or a value plus pagination metadata.
interface HandlerPayload {
    data?: unknown;
    metadata?: unknown;
}

const hasKey = (value: unknown, key: keyof HandlerPayload): boolean => typeof value === 'object' && value !== null && key in value;

// Serializes a handler's return into the uniform envelope. With a Dto (supplied
// via @ApiResponseDto) it strips every field not marked @Expose(), so entities
// can be returned straight from a service without leaking columns.
@Injectable()
export class ResponseDtoInterceptor<T> implements NestInterceptor {
    constructor(
        private readonly dto?: new (...args: any[]) => T,
        private readonly messageCode: string = MESSAGE_CODE.SUCCESS,
    ) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        const res = context.switchToHttp().getResponse<Response>();

        return next.handle().pipe(
            map((payload: unknown) => {
                const statusCode = res.statusCode;
                const raw = hasKey(payload, 'data') ? (payload as HandlerPayload).data : payload;
                const metadata = hasKey(payload, 'metadata') ? (payload as HandlerPayload).metadata : undefined;

                const data = raw === undefined || raw === null || !this.dto ? raw : plainToInstance(this.dto, raw, { excludeExtraneousValues: true });

                return {
                    success: statusCode < 400,
                    statusCode,
                    message: getMessage(this.messageCode),
                    ...(metadata ? { metadata } : {}),
                    ...(data === undefined ? {} : { data }),
                };
            }),
        );
    }
}
