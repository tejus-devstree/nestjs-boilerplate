import { HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { OtpPurpose, UserStatus } from '../../common/constants/enum';
import { MESSAGE_CODE } from '../../common/constants/message-code.enum';
import { Permission, permissionsFor } from '../../common/constants/permission.enum';
import { AppException } from '../../common/exceptions/app.exception';
import { hashPassword, verifyPassword } from '../../common/utils/password.util';
import { User } from '../../database/entities/user.entity';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';
import { OtpChallenge, OtpService } from '../otp/otp.service';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RequestContext, TokenPair, TokenService } from './services/token.service';

export interface AuthResult extends TokenPair {
    // permissions ride along so a client can decide on admin UI straight from
    // the login response, without a GET /users/me first.
    user: User & { permissions: Permission[] };
}

/**
 * Signing up is two steps, and tokens belong to the second one:
 *
 *   register     -> account created, unverified, code emailed. NO tokens.
 *   verify-otp   -> email confirmed, tokens issued.
 *
 * Login refuses an unverified account and sends a fresh code, so a user who
 * abandoned signup and came back — possibly on another device — lands on the
 * verification screen with a code already on its way rather than a dead end.
 */
@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UsersService,
        private readonly tokenService: TokenService,
        private readonly otpService: OtpService,
        private readonly mailService: MailService,
        config: ConfigService,
    ) {
        this.resetUrl = config.get<string>('passwordReset.url')!;
    }

    private readonly resetUrl: string;

    /** Creates the account and emails a code. Deliberately returns no tokens. */
    async register(dto: RegisterDto): Promise<OtpChallenge> {
        const existing = await this.usersService.findByEmail(dto.email);

        if (existing) {
            // A verified account is a genuine conflict. An unverified one is
            // someone retrying a signup they never finished — let them through
            // with a fresh password and a new code, rather than stranding them
            // on an address they cannot log into or re-register with.
            if (existing.emailVerified) {
                throw new AppException(MESSAGE_CODE.EMAIL_ALREADY_REGISTERED, HttpStatus.CONFLICT);
            }

            // Retrying a signup replaces what the first attempt got wrong —
            // password and username included — so the details from this
            // attempt win. The username check runs first: it is the one thing
            // here that can be refused.
            await this.usersService.assertUsernameAvailable(dto.username, existing.id);
            await this.usersService.setPassword(existing.id, await hashPassword(dto.password));
            await this.usersService.applySignupDetails(existing.id, {
                username: dto.username,
                name: dto.name,
                phone: dto.phone ?? null,
                termsAcceptedAt: new Date(),
            });
            return this.otpService.issue({ email: existing.email, purpose: OtpPurpose.EMAIL_VERIFICATION, userId: existing.id });
        }

        await this.usersService.assertUsernameAvailable(dto.username);
        const user = await this.usersService.create({
            email: dto.email,
            username: dto.username,
            passwordHash: await hashPassword(dto.password),
            name: dto.name,
            phone: dto.phone ?? null,
            // The API no longer takes an acceptance flag — the signup form gates
            // on the checkbox — so this records when the account was created
            // under those terms rather than a confirmation the server checked.
            termsAcceptedAt: new Date(),
        });

        return this.otpService.issue({ email: user.email, purpose: OtpPurpose.EMAIL_VERIFICATION, userId: user.id });
    }

    /** Confirms the emailed code and logs the user in. */
    async verifyEmailOtp(dto: VerifyOtpDto, ctx: RequestContext = {}): Promise<AuthResult> {
        const record = await this.otpService.verify(dto.email, dto.code, OtpPurpose.EMAIL_VERIFICATION);

        const user = record.userId ? await this.usersService.findById(record.userId) : await this.usersService.findByEmail(dto.email);
        if (!user) throw new AppException(MESSAGE_CODE.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
        // Before anything is written: a disabled account's verification changes
        // nothing and issues no tokens.
        if (user.status !== UserStatus.ACTIVE) throw new AppException(MESSAGE_CODE.ACCOUNT_SUSPENDED, HttpStatus.LOCKED);

        if (!user.emailVerified) {
            await this.usersService.markEmailVerified(user.id);
            user.emailVerified = true;
        }

        await this.usersService.touchLastLogin(user.id);
        const pair = await this.tokenService.issueForUser(user, dto.deviceInfo, ctx);
        return { ...pair, user: { ...user, permissions: [...permissionsFor(user.role)] } };
    }

    /**
     * Sends another code. Answers the same shape whether or not the address has
     * a pending verification, so it cannot be used to discover which emails are
     * registered.
     */
    async resendEmailOtp(email: string): Promise<OtpChallenge> {
        const user = await this.usersService.findByEmail(email);

        if (!user || user.emailVerified) {
            return { email, expiresIn: 0, resendAvailableIn: 0 };
        }

        return this.otpService.issue({ email: user.email, purpose: OtpPurpose.EMAIL_VERIFICATION, userId: user.id }, true);
    }

    async login(dto: LoginDto, ctx: RequestContext = {}): Promise<AuthResult> {
        const user = await this.usersService.findByEmailWithPassword(dto.email);

        // Same error whether the email is unknown or the password is wrong —
        // otherwise this endpoint doubles as an account-enumeration oracle.
        if (!user || !(await verifyPassword(dto.password, user.passwordHash))) {
            throw new UnauthorizedException(MESSAGE_CODE.INVALID_CREDENTIALS);
        }

        // Also past the password check, so it reveals nothing to a stranger.
        // Ahead of the verification branch: a disabled account gets no code.
        if (user.status !== UserStatus.ACTIVE) throw new AppException(MESSAGE_CODE.ACCOUNT_SUSPENDED, HttpStatus.LOCKED);

        // Only past the password check, so this reveals nothing to a stranger.
        if (!user.emailVerified) {
            // Best effort: the cooldown may refuse, and that must not turn a
            // "verify your email" answer into a rate-limit error.
            await this.otpService.issue({ email: user.email, purpose: OtpPurpose.EMAIL_VERIFICATION, userId: user.id }, true).catch(() => undefined);
            throw new AppException(MESSAGE_CODE.EMAIL_NOT_VERIFIED, HttpStatus.FORBIDDEN);
        }

        await this.usersService.touchLastLogin(user.id);
        const pair = await this.tokenService.issueForUser(user, dto.deviceInfo, ctx);
        return { ...pair, user: { ...user, permissions: [...permissionsFor(user.role)] } };
    }

    async refresh(refreshToken: string): Promise<AuthResult> {
        const { pair, user } = await this.tokenService.rotate(refreshToken);
        return { ...pair, user: { ...user, permissions: [...permissionsFor(user.role)] } };
    }

    async logout(userId: string, refreshToken?: string): Promise<void> {
        await this.tokenService.revoke(userId, refreshToken);
    }

    async logoutAll(userId: string): Promise<number> {
        return this.tokenService.revoke(userId);
    }

    /**
     * Step 1 of a reset: email a link.
     *
     * Answers identically whether or not the address has an account. A "no such
     * user" here would be a free membership oracle — and unlike login, there is
     * no password to fail first, so anyone could enumerate the user base.
     */
    async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
        const user = await this.usersService.findByEmail(dto.email);
        if (!user) return;

        const { token } = await this.otpService.issueToken({ email: user.email, purpose: OtpPurpose.PASSWORD_RESET, userId: user.id });
        const separator = this.resetUrl.includes('?') ? '&' : '?';
        const link = `${this.resetUrl}${separator}token=${encodeURIComponent(token)}`;

        await this.mailService.send(this.otpService.buildResetEmail(user.email, link));
    }

    /**
     * Step 2: check the link token and set the new password.
     *
     * Following the link proves control of the mailbox, so this also verifies
     * the address — otherwise someone who registered, never verified, then
     * forgot their password would be stuck: unable to log in, and unable to
     * re-register against an address that already exists.
     */
    async resetPassword(dto: ResetPasswordDto): Promise<void> {
        const record = await this.otpService.verifyToken(dto.token, OtpPurpose.PASSWORD_RESET);

        const user = record.userId ? await this.usersService.findById(record.userId) : await this.usersService.findByEmail(record.email);
        if (!user) throw new AppException(MESSAGE_CODE.USER_NOT_FOUND, HttpStatus.NOT_FOUND);

        await this.usersService.setPassword(user.id, await hashPassword(dto.newPassword));
        if (!user.emailVerified) await this.usersService.markEmailVerified(user.id);

        // Whoever knew the old password — including whoever prompted this reset
        // — loses every session. That is the point of a reset.
        await this.tokenService.revoke(user.id);
    }

    async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
        const user = await this.usersService.findByIdWithPassword(userId);
        if (!user || !(await verifyPassword(dto.currentPassword, user.passwordHash))) {
            throw new UnauthorizedException(MESSAGE_CODE.INVALID_CREDENTIALS);
        }

        await this.usersService.setPassword(userId, await hashPassword(dto.newPassword));
        // Every existing session was minted against the old password; drop them
        // all so a changed password actually locks other devices out.
        await this.tokenService.revoke(userId);
    }
}
