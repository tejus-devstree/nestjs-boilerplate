import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { AppRequest } from '../types/request.types';

// Stamps every request with an id (honouring an inbound X-Request-Id from a
// gateway) and echoes it back. Log lines and error envelopes carry the same id,
// so a user-reported failure can be traced to its request.
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
    use(req: AppRequest, res: Response, next: NextFunction): void {
        const incoming = req.headers['x-request-id'];
        const requestId = (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID();
        req.requestId = requestId;
        res.setHeader('X-Request-Id', requestId);
        next();
    }
}
