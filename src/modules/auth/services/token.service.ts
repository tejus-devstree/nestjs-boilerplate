import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DateTime } from 'luxon';
import { Repository } from 'typeorm';
import { MESSAGE_CODE } from '../../../common/constants/message-code.enum';
import { RevokeReason, UserStatus } from '../../../common/constants/enum';
import { ttlToSeconds } from '../../../common/utils/ttl.util';
import { Session } from '../../../database/entities/session.entity';
import { User } from '../../../database/entities/user.entity';
import { DeviceInfoDto } from '../dto/device-info.dto';

export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}

export interface RequestContext {
    ipAddress?: string | null;
    userAgent?: string | null;
}

/**
 * Owns the token lifecycle: mint, rotate, revoke.
 *
 * Access tokens are short-lived HS256 JWTs — stateless, never stored. Refresh
 * tokens are opaque random strings whose SHA-256 hash lives on the session row,
 * so a database dump does not hand out working sessions, and revocation is a
 * single UPDATE. Rotating on every refresh means a stolen refresh token is only
 * good until the real client next refreshes.
 */
@Injectable()
export class TokenService {
    private readonly accessTtl: string;
    private readonly refreshTtl: string;

    constructor(
        private readonly jwt: JwtService,
        config: ConfigService,
        @InjectRepository(Session)
        private readonly sessionRepo: Repository<Session>,
    ) {
        this.accessTtl = config.get<string>('jwt.accessTtl')!;
        this.refreshTtl = config.get<string>('jwt.refreshTtl')!;
    }

    /** Mint a pair and record (or refresh) the device's session row. */
    async issueForUser(user: User, deviceInfo?: DeviceInfoDto | null, ctx: RequestContext = {}): Promise<TokenPair> {
        const refreshToken = randomBytes(32).toString('hex');
        const now = DateTime.utc();
        const expiresAt = now.plus({ seconds: ttlToSeconds(this.refreshTtl) }).toJSDate();

        // One row per device: a re-login from a known device updates in place
        // instead of accumulating dead sessions.
        const existing = deviceInfo?.deviceId
            ? await this.sessionRepo.findOne({ where: { userId: user.id, deviceId: deviceInfo.deviceId, isLoggedIn: true } })
            : null;

        const row =
            existing ??
            this.sessionRepo.create({
                userId: user.id,
                deviceId: deviceInfo?.deviceId ?? null,
            });

        Object.assign(row, {
            refreshTokenHash: this.hash(refreshToken),
            deviceName: deviceInfo?.deviceName ?? row.deviceName ?? null,
            deviceType: deviceInfo?.deviceType ?? row.deviceType ?? null,
            appVersion: deviceInfo?.appVersion ?? row.appVersion ?? null,
            pushToken: deviceInfo?.pushToken ?? row.pushToken ?? null,
            ipAddress: ctx.ipAddress ?? null,
            userAgent: ctx.userAgent ?? null,
            lastActivityAt: now.toJSDate(),
            expiresAt,
            revokedAt: null,
            revokeReason: null,
            isLoggedIn: true,
        });

        await this.sessionRepo.save(row);

        return { accessToken: await this.signAccessToken(user), refreshToken, expiresIn: ttlToSeconds(this.accessTtl) };
    }

    /** Verify a refresh token and swap it for a fresh pair. */
    async rotate(refreshToken: string): Promise<{ pair: TokenPair; user: User }> {
        const session = await this.sessionRepo.findOne({
            where: { refreshTokenHash: this.hash(refreshToken) },
            relations: { user: true },
        });

        if (!session || !session.isLoggedIn || session.revokedAt || !session.user) {
            throw new UnauthorizedException(MESSAGE_CODE.SESSION_INVALID);
        }
        if (session.expiresAt && DateTime.fromJSDate(session.expiresAt) < DateTime.utc()) {
            throw new UnauthorizedException(MESSAGE_CODE.SESSION_INVALID);
        }
        // Suspending through the admin API revokes sessions as well; this also
        // covers a status changed any other way.
        if (session.user.status !== UserStatus.ACTIVE) {
            throw new UnauthorizedException(MESSAGE_CODE.SESSION_INVALID);
        }

        const newRefreshToken = randomBytes(32).toString('hex');
        const now = DateTime.utc();
        session.refreshTokenHash = this.hash(newRefreshToken);
        session.lastActivityAt = now.toJSDate();
        session.expiresAt = now.plus({ seconds: ttlToSeconds(this.refreshTtl) }).toJSDate();
        await this.sessionRepo.save(session);

        return {
            pair: { accessToken: await this.signAccessToken(session.user), refreshToken: newRefreshToken, expiresIn: ttlToSeconds(this.accessTtl) },
            user: session.user,
        };
    }

    /**
     * Revoke one session when given a refresh token, else all of the user's.
     * `reason` labels the all-sessions case; admin actions pass ADMIN.
     */
    async revoke(userId: string, refreshToken?: string, reason: RevokeReason = RevokeReason.LOGOUT_ALL): Promise<number> {
        const now = new Date();

        if (refreshToken) {
            const result = await this.sessionRepo.update(
                { userId, refreshTokenHash: this.hash(refreshToken), isLoggedIn: true },
                { isLoggedIn: false, refreshTokenHash: null, revokedAt: now, revokeReason: RevokeReason.LOGOUT },
            );
            return result.affected ?? 0;
        }

        const result = await this.sessionRepo.update(
            { userId, isLoggedIn: true },
            { isLoggedIn: false, refreshTokenHash: null, revokedAt: now, revokeReason: reason },
        );
        return result.affected ?? 0;
    }

    private signAccessToken(user: User): Promise<string> {
        return this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role }, { algorithm: 'HS256', expiresIn: this.accessTtl as unknown as number });
    }

    // Refresh tokens are stored hashed. SHA-256 (not bcrypt) is right here: the
    // input is 256 bits of entropy we generated, so there is nothing to brute
    // force, and lookups must stay indexable.
    private hash(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }
}
