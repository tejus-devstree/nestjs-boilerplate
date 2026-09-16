import { BadRequestException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { DateTime } from 'luxon';
import { IsNull, Repository } from 'typeorm';
import { OtpPurpose } from '../../common/constants/enum';
import { MESSAGE_CODE } from '../../common/constants/message-code.enum';
import { AppException } from '../../common/exceptions/app.exception';
import { OtpVerification } from '../../database/entities/otp-verification.entity';
import { SendMailInput } from '../mail/mail.service';
import { MailService } from '../mail/mail.service';

export interface IssueOtpParams {
    email: string;
    purpose: OtpPurpose;
    userId?: string | null;
}

export interface OtpChallenge {
    email: string;
    /** Seconds until the code expires. */
    expiresIn: number;
    /** Seconds until another code may be requested. */
    resendAvailableIn: number;
}

/**
 * Issues, resends and verifies emailed one-time codes.
 *
 * Codes are random and stored only as an HMAC, so a database dump yields
 * nothing usable and comparison is constant-time. One live code per
 * (email, purpose): issuing a new one supersedes the old, which is what makes
 * "resend" mean *replace* rather than "now two codes work".
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface EmailCopy {
    subjectNoun: string;
    heading: string;
    intro: string;
    lead: string;
    disclaimer: string;
}

// Only the code-based purposes need this; password reset sends a link.
const EMAIL_COPY: Partial<Record<OtpPurpose, EmailCopy>> = {
    [OtpPurpose.EMAIL_VERIFICATION]: {
        subjectNoun: 'verification code',
        heading: 'Confirm your email',
        intro: 'Enter this code in the app to finish setting up your account.',
        lead: 'Your verification code is',
        disclaimer: 'If you did not create a account, you can ignore this email.',
    },
};

@Injectable()
export class OtpService {
    private readonly length: number;
    private readonly ttlSeconds: number;
    private readonly maxAttempts: number;
    private readonly cooldownSeconds: number;
    private readonly resendMaxPerWindow: number;
    private readonly secret: string;
    private readonly linkTtlSeconds: number;
    private readonly staticCode: string | null;
    private readonly logger = new Logger(OtpService.name);

    constructor(
        config: ConfigService,
        @InjectRepository(OtpVerification)
        private readonly otpRepo: Repository<OtpVerification>,
        private readonly mail: MailService,
    ) {
        this.length = config.get<number>('otp.length')!;
        this.ttlSeconds = config.get<number>('otp.ttlSeconds')!;
        this.maxAttempts = config.get<number>('otp.maxAttempts')!;
        this.cooldownSeconds = config.get<number>('otp.resendCooldownSeconds')!;
        this.resendMaxPerWindow = config.get<number>('otp.resendMaxPerWindow')!;
        this.secret = config.get<string>('otp.secret')!;
        this.linkTtlSeconds = config.get<number>('passwordReset.ttlSeconds')!;
        this.staticCode = config.get<string | null>('otp.staticCode') ?? null;

        // Loud on every boot, because the whole point of the setting is that it
        // makes accounts guessable. Production is allowed to run with it, so
        // the only defence left is that the line is impossible to miss in a log.
        if (this.staticCode) {
            const message = `OTP_STATIC_CODE is set: every emailed code is "${this.staticCode}". Anyone who knows an email address can verify it.`;
            if (config.get<string>('nodeEnv') === 'production') this.logger.error(`${message} THIS IS A PRODUCTION DEPLOYMENT.`);
            else this.logger.warn(message);
        }
    }

    /**
     * Send a code, replacing any live one for this email and purpose.
     *
     * `enforceCooldown` is on for client-triggered resends and off when the
     * send is a side effect of another action (registering, or a login that
     * discovers the account is unverified) — those are already rate limited by
     * the endpoint, and a user who just signed up should not be told to wait.
     */
    async issue(params: IssueOtpParams, enforceCooldown = false): Promise<OtpChallenge> {
        const now = DateTime.utc();
        const existing = await this.findLive(params.email, params.purpose);

        if (existing && enforceCooldown) {
            this.assertCooldownElapsed(existing, now);
            this.assertResendBudget(existing);
        }

        const code = this.generateCode();
        const row =
            existing ??
            this.otpRepo.create({
                email: params.email,
                purpose: params.purpose,
                userId: params.userId ?? null,
                resendCount: 0,
            });

        row.codeHash = this.hash(code);
        row.expiresAt = now.plus({ seconds: this.ttlSeconds }).toJSDate();
        row.lastSentAt = now.toJSDate();
        // A fresh code deserves a fresh attempt budget; otherwise a burnt-out
        // record would keep rejecting correct codes.
        row.attempts = 0;
        row.maxAttempts = this.maxAttempts;
        row.userId = params.userId ?? row.userId ?? null;
        if (existing) row.resendCount += 1;

        await this.otpRepo.save(row);
        await this.mail.send(this.buildEmail(params.email, code, params.purpose));

        // Says which generator produced the code, so "why is 123456 rejected"
        // is answered by one grep rather than by reading the mail body. The
        // value is printed only when it came from OTP_STATIC_CODE — a random
        // code is a live secret and stays out of the log.
        this.logger.log(
            `otp issued email=${params.email} purpose=${params.purpose} source=${this.staticCode ? `OTP_STATIC_CODE code=${this.staticCode}` : 'random'} ttl=${this.ttlSeconds}s resends=${row.resendCount}`,
        );

        return { email: params.email, expiresIn: this.ttlSeconds, resendAvailableIn: this.cooldownSeconds };
    }

    /**
     * Issue a single-use link credential instead of a typed code.
     *
     * The token is `<recordId>.<secret>`: the id makes lookup a primary-key
     * hit, and only the secret's HMAC is stored — so the same table backs both
     * flows without a link ever being recoverable from a database dump.
     */
    async issueToken(params: IssueOtpParams): Promise<{ token: string; expiresIn: number }> {
        const now = DateTime.utc();
        const secret = randomBytes(32).toString('hex');

        // A fresh link supersedes any outstanding one for this address and
        // purpose — otherwise every "resend" would leave another working link
        // in an inbox.
        await this.otpRepo.update({ email: params.email, purpose: params.purpose, consumedAt: IsNull() }, { consumedAt: now.toJSDate() });

        const row = await this.otpRepo.save(
            this.otpRepo.create({
                email: params.email,
                purpose: params.purpose,
                userId: params.userId ?? null,
                codeHash: this.hash(secret),
                expiresAt: now.plus({ seconds: this.linkTtlSeconds }).toJSDate(),
                lastSentAt: now.toJSDate(),
                attempts: 0,
                maxAttempts: this.maxAttempts,
                resendCount: 0,
            }),
        );

        return { token: `${row.id}.${secret}`, expiresIn: this.linkTtlSeconds };
    }

    /** Verify and consume a link token. Every failure reads the same. */
    async verifyToken(token: string, purpose: OtpPurpose): Promise<OtpVerification> {
        const separator = token.indexOf('.');
        if (separator <= 0) throw new AppException(MESSAGE_CODE.RESET_LINK_INVALID, HttpStatus.BAD_REQUEST);

        const id = token.slice(0, separator);
        const secret = token.slice(separator + 1);

        // A malformed id would otherwise blow up the uuid comparison in
        // Postgres rather than returning a clean error.
        if (!UUID_PATTERN.test(id)) throw new AppException(MESSAGE_CODE.RESET_LINK_INVALID, HttpStatus.BAD_REQUEST);

        const row = await this.otpRepo.findOne({ where: { id, purpose } });
        if (!row || row.consumedAt || !this.matches(secret, row.codeHash)) {
            throw new AppException(MESSAGE_CODE.RESET_LINK_INVALID, HttpStatus.BAD_REQUEST);
        }
        if (DateTime.fromJSDate(row.expiresAt) < DateTime.utc()) {
            throw new AppException(MESSAGE_CODE.RESET_LINK_EXPIRED, HttpStatus.BAD_REQUEST);
        }

        row.consumedAt = DateTime.utc().toJSDate();
        return this.otpRepo.save(row);
    }

    /** The reset email. A link, so the recipient clicks rather than transcribes. */
    buildResetEmail(to: string, link: string): SendMailInput {
        const minutes = Math.max(1, Math.round(this.linkTtlSeconds / 60));

        return {
            to,
            subject: 'Reset your password',
            text: `Open this link to choose a new password: ${link}\n\nIt expires in ${minutes} minutes and can be used once.\n\nIf you did not request a password reset, you can ignore this email — your password has not changed.`,
            html: `
                <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1b1b1b">
                    <h1 style="margin:0 0 8px;font-size:20px">Reset your password</h1>
                    <p style="margin:0 0 24px;color:#555;font-size:15px">Click the button below to choose a new password.</p>
                    <p style="margin:0 0 24px">
                        <a href="${link}" style="display:inline-block;background:#F42F59;color:#fff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:999px">Set a new password</a>
                    </p>
                    <p style="margin:0 0 8px;color:#555;font-size:14px">This link expires in ${minutes} minutes and can be used once.</p>
                    <p style="margin:0 0 16px;color:#888;font-size:13px">If the button does not work, paste this into your browser:<br><span style="word-break:break-all">${link}</span></p>
                    <p style="margin:0;color:#888;font-size:13px">If you did not request a password reset, you can ignore this email — your password has not changed.</p>
                </div>
            `.trim(),
        };
    }

    /**
     * Check a code and consume it. Returns the record so the caller can act on
     * `userId`.
     *
     * Every failure is the same message: distinguishing "no such code" from
     * "wrong code" would turn this into an oracle for which addresses have a
     * verification pending.
     */
    async verify(email: string, code: string, purpose: OtpPurpose): Promise<OtpVerification> {
        const row = await this.findLive(email, purpose);
        if (!row) {
            // The client is told nothing (see above); the log is where the four
            // failure modes are actually distinguishable.
            this.logVerify(email, purpose, 'no_live_code');
            throw new AppException(MESSAGE_CODE.OTP_INVALID, HttpStatus.BAD_REQUEST);
        }

        if (DateTime.fromJSDate(row.expiresAt) < DateTime.utc()) {
            this.logVerify(email, purpose, 'expired', `expiredAt=${row.expiresAt.toISOString()}`);
            throw new AppException(MESSAGE_CODE.OTP_EXPIRED, HttpStatus.BAD_REQUEST);
        }
        if (row.attempts >= row.maxAttempts) {
            this.logVerify(email, purpose, 'attempts_exhausted', `attempts=${row.attempts}/${row.maxAttempts}`);
            throw new AppException(MESSAGE_CODE.OTP_TOO_MANY_ATTEMPTS, HttpStatus.TOO_MANY_REQUESTS);
        }

        if (!this.matches(code, row.codeHash)) {
            row.attempts += 1;
            await this.otpRepo.save(row);
            // With a static code in force the submitted value is not a secret,
            // and seeing it is the whole point of the setting.
            this.logVerify(email, purpose, 'code_mismatch', `attempts=${row.attempts}/${row.maxAttempts}${this.staticCode ? ` submitted=${code}` : ''}`);
            throw new AppException(MESSAGE_CODE.OTP_INVALID, HttpStatus.BAD_REQUEST);
        }

        row.consumedAt = DateTime.utc().toJSDate();
        this.logVerify(email, purpose, 'ok', `attempts=${row.attempts}/${row.maxAttempts}`);
        return this.otpRepo.save(row);
    }

    /** One line per verification attempt, successes included. */
    private logVerify(email: string, purpose: OtpPurpose, outcome: string, detail = ''): void {
        const line = `otp verify email=${email} purpose=${purpose} outcome=${outcome} static=${this.staticCode ? 'on' : 'off'}${detail ? ` ${detail}` : ''}`;
        if (outcome === 'ok') this.logger.log(line);
        else this.logger.warn(line);
    }

    /**
     * The email carrying a code. Kept here rather than in the mail driver,
     * because the driver's job is delivery — what an email says is this
     * module's business, and the same driver will carry other messages.
     *
     * The wording changes with the purpose: "confirm your email" and "reset
     * your password" are different asks, and a reset email in particular has to
     * tell a recipient who did not request it that someone tried.
     */
    private buildEmail(to: string, code: string, purpose: OtpPurpose): SendMailInput {
        const minutes = Math.max(1, Math.round(this.ttlSeconds / 60));
        const copy = EMAIL_COPY[purpose]!;

        return {
            to,
            subject: `${code} is your ${copy.subjectNoun}`,
            text: `${copy.lead} ${code}. It expires in ${minutes} minutes.\n\n${copy.disclaimer}`,
            html: `
                <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1b1b1b">
                    <h1 style="margin:0 0 8px;font-size:20px">${copy.heading}</h1>
                    <p style="margin:0 0 24px;color:#555;font-size:15px">${copy.intro}</p>
                    <p style="margin:0 0 24px;font-size:34px;font-weight:700;letter-spacing:8px">${code}</p>
                    <p style="margin:0 0 8px;color:#555;font-size:14px">It expires in ${minutes} minutes.</p>
                    <p style="margin:0;color:#888;font-size:13px">${copy.disclaimer}</p>
                </div>
            `.trim(),
        };
    }

    /** The newest unconsumed code for an address and purpose, if any. */
    private findLive(email: string, purpose: OtpPurpose): Promise<OtpVerification | null> {
        return this.otpRepo.findOne({
            where: { email, purpose, consumedAt: IsNull() },
            order: { createdAt: 'DESC' },
        });
    }

    private assertCooldownElapsed(row: OtpVerification, now: DateTime): void {
        const elapsed = now.diff(DateTime.fromJSDate(row.lastSentAt), 'seconds').seconds;
        if (elapsed < this.cooldownSeconds) {
            // Carries the remaining seconds, so it stays a plain string rather
            // than a code — getMessage() passes unknown input through unchanged.
            throw new BadRequestException(`A code was sent recently. Try again in ${Math.ceil(this.cooldownSeconds - elapsed)}s.`);
        }
    }

    private assertResendBudget(row: OtpVerification): void {
        if (row.resendCount >= this.resendMaxPerWindow) {
            throw new AppException(MESSAGE_CODE.OTP_RESEND_LIMIT, HttpStatus.TOO_MANY_REQUESTS);
        }
    }

    /**
     * A uniformly random code of the configured length. `randomInt` is
     * cryptographically secure and, unlike `Math.random() * n`, unbiased —
     * which matters when the whole secret is six digits.
     */
    private generateCode(): string {
        // Only the typed-code flows are affected. A reset link's secret is 32
        // random bytes from issueToken() and stays unguessable either way.
        if (this.staticCode) return this.staticCode;

        const max = 10 ** this.length;
        return String(randomInt(0, max)).padStart(this.length, '0');
    }

    private hash(code: string): string {
        return createHmac('sha256', this.secret).update(code).digest('hex');
    }

    private matches(code: string, expectedHash: string): boolean {
        const actual = Buffer.from(this.hash(code));
        const expected = Buffer.from(expectedHash);
        // Equal lengths always, since both are hex digests of the same HMAC —
        // the guard is for a malformed stored value, not for timing.
        return actual.length === expected.length && timingSafeEqual(actual, expected);
    }
}
