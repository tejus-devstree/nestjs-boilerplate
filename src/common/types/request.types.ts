import { Request } from 'express';
import { JwtUser } from '../decorators/current-user.decorator';

/**
 * The Express request as this app actually uses it: `requestId` is stamped by
 * RequestIdMiddleware, `user` by JwtStrategy via Passport. Both are optional —
 * a @Public() route has no user, and middleware may not have run in a test.
 */
export interface AppRequest extends Request {
    requestId?: string;
    user?: JwtUser;
}
