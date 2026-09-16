import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserStatus } from '../../../common/constants/enum';
import { JwtUser } from '../../../common/decorators/current-user.decorator';
import { MESSAGE_CODE } from '../../../common/constants/message-code.enum';
import { UsersService } from '../../users/users.service';

export interface AccessTokenPayload {
    sub: string;
    email: string;
    role: string;
}

/**
 * Verifies the bearer token and turns it into the JwtUser that @CurrentUser()
 * hands to controllers.
 *
 * It re-reads the user on every request: a deleted or suspended account must
 * stop working immediately, and an access token cannot be revoked mid-flight.
 * That is one indexed primary-key lookup per request — swap in a short-lived
 * cache if it ever shows up in the numbers.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        config: ConfigService,
        private readonly usersService: UsersService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: config.get<string>('jwt.secret')!,
            algorithms: ['HS256'],
        });
    }

    async validate(payload: AccessTokenPayload): Promise<JwtUser> {
        const user = await this.usersService.findById(payload.sub);
        if (!user || user.status !== UserStatus.ACTIVE) {
            throw new UnauthorizedException(MESSAGE_CODE.USER_NOT_FOUND);
        }
        return { userId: user.id, email: user.email, role: user.role };
    }
}
