import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { Role } from '../constants/enum';

// What JwtStrategy.validate() puts on the request. Not the User entity —
// only the identity claims a handler needs without another DB round trip.
export interface JwtUser {
    userId: string;
    email: string;
    role: Role;
}

//   @CurrentUser() user: JwtUser      -> the whole object
//   @CurrentUser('userId') id: string -> one field
// Undefined on a @Public() route, since no guard populated it.
export const CurrentUser = createParamDecorator((data: keyof JwtUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: JwtUser }>();
    const user = request.user;
    return data ? user?.[data] : user;
});
