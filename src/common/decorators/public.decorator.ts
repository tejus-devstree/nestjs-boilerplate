import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiSecurity } from '@nestjs/swagger';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Opts a route (or a whole controller) OUT of authentication.
 *
 * Authentication is on by default: JwtAuthGuard is registered app-wide as an
 * APP_GUARD, so every endpoint requires a valid bearer token unless it carries
 * this decorator. That inverts the usual Nest habit — you never write
 * @UseGuards(JwtAuthGuard), you only ever mark the few open ones.
 *
 *   @Public()
 *   @Post('login')
 *   login() { ... }
 *
 * It also clears the route's OpenAPI security requirement, which the spec
 * otherwise applies to everything (see bootstrap's addSecurityRequirements).
 * Doing both in one decorator is the point: the documented auth and the
 * enforced auth cannot drift apart, because there is nothing to forget.
 */
export const Public = () => applyDecorators(SetMetadata(IS_PUBLIC_KEY, true), ApiSecurity({}));
