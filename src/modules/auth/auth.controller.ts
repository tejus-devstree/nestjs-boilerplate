import { Body, Controller, Headers, HttpStatus, Ip, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { MESSAGE_CODE } from '../../common/constants/message-code.enum';
import { ApiResponseDto } from '../../common/decorators/api-response-dto.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthTokensResponseDto } from '../../common/dtos/response/auth-tokens.response.dto';
import { MessageResponseDto } from '../../common/dtos/response/message.response.dto';
import { OtpChallengeResponseDto } from '../../common/dtos/response/otp-challenge.response.dto';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';

/**
 * Note what is NOT here: @UseGuards(JwtAuthGuard). The guard is global, so
 * these routes are authenticated by default, and the credential-exchange ones
 * opt out with @Public() — which also clears their OpenAPI security
 * requirement, so the docs match what the guard actually does.
 */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Public()
    @Post('register')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    @ApiOperation({
        summary: 'Create an account and email a verification code.',
        description: [
            'Returns **no tokens**. The account exists but is unverified until the code is confirmed.',
            'Follow with `POST /auth/verify-otp` to finish signing up and receive tokens.',
            '',
            'Re-registering an address that exists but was never verified is allowed: it resets the',
            'password and sends a new code, rather than stranding a half-finished signup.',
        ].join('\n'),
    })
    @ApiResponseDto(OtpChallengeResponseDto, HttpStatus.CREATED, MESSAGE_CODE.OTP_SENT, undefined, [HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT])
    async register(@Body() dto: RegisterDto) {
        return { data: await this.authService.register(dto) };
    }

    @Public()
    @Post('verify-otp')
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({
        summary: 'Confirm the emailed code and receive tokens.',
        description: [
            'On success the email is marked verified and a token pair is issued. This is where signup actually completes.',
            'A disabled account (status not `active`) is refused with **423 ACCOUNT_SUSPENDED**.',
        ].join('\n'),
    })
    @ApiResponseDto(AuthTokensResponseDto, HttpStatus.OK, MESSAGE_CODE.EMAIL_VERIFIED, undefined, [
        HttpStatus.BAD_REQUEST,
        HttpStatus.NOT_FOUND,
        HttpStatus.LOCKED,
        HttpStatus.TOO_MANY_REQUESTS,
    ])
    async verifyOtp(@Body() dto: VerifyOtpDto, @Headers('user-agent') userAgent?: string, @Ip() ip?: string) {
        return { data: await this.authService.verifyEmailOtp(dto, { ipAddress: ip, userAgent }) };
    }

    @Public()
    @Post('resend-otp')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    @ApiOperation({
        summary: 'Send another verification code.',
        description: 'Answers the same way whether or not the address is awaiting verification, so it cannot be used to discover registered emails.',
    })
    @ApiResponseDto(OtpChallengeResponseDto, HttpStatus.OK, MESSAGE_CODE.OTP_RESENT, undefined, [HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS])
    async resendOtp(@Body() dto: ResendOtpDto) {
        return { data: await this.authService.resendEmailOtp(dto.email) };
    }

    @Public()
    @Post('login')
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({
        summary: 'Exchange email + password for a token pair.',
        description: [
            'An unverified account is refused with **403 EMAIL_NOT_VERIFIED**, and a fresh code is emailed',
            'automatically — send the user to the verify screen and call `POST /auth/verify-otp`.',
            '',
            'A disabled account (suspended or deactivated by an admin) is refused with **423 ACCOUNT_SUSPENDED**,',
            'and no code is sent. A distinct status, so a client can branch on it without reading the message.',
            'Both refusals come only after a correct password.',
        ].join('\n'),
    })
    @ApiResponseDto(AuthTokensResponseDto, HttpStatus.OK, MESSAGE_CODE.LOGIN_SUCCESS, undefined, [
        HttpStatus.UNAUTHORIZED,
        HttpStatus.FORBIDDEN,
        HttpStatus.LOCKED,
        HttpStatus.TOO_MANY_REQUESTS,
    ])
    async login(@Body() dto: LoginDto, @Headers('user-agent') userAgent?: string, @Ip() ip?: string) {
        return { data: await this.authService.login(dto, { ipAddress: ip, userAgent }) };
    }

    @Public()
    @Post('refresh')
    @ApiOperation({ summary: 'Swap a refresh token for a fresh pair (the old one stops working).' })
    @ApiResponseDto(AuthTokensResponseDto, HttpStatus.OK, MESSAGE_CODE.TOKEN_REFRESHED, undefined, [HttpStatus.UNAUTHORIZED])
    async refresh(@Body() dto: RefreshTokenDto) {
        return { data: await this.authService.refresh(dto.refreshToken) };
    }

    @Post('logout')
    @ApiOperation({ summary: 'End this session, or every session when no refresh token is given.' })
    @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.LOGOUT_SUCCESS)
    async logout(@CurrentUser() user: JwtUser, @Body() dto: LogoutDto) {
        await this.authService.logout(user.userId, dto.refreshToken);
        return { data: { ok: true } };
    }

    @Post('logout-all')
    @ApiOperation({ summary: 'End every session for the current user.' })
    @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.LOGOUT_ALL_SUCCESS)
    async logoutAll(@CurrentUser() user: JwtUser) {
        await this.authService.logoutAll(user.userId);
        return { data: { ok: true } };
    }

    @Public()
    @Post('forgot-password')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    @ApiOperation({
        summary: 'Email a password reset link.',
        description: [
            'Step 1 of two. Sends a single-use link to `PASSWORD_RESET_URL?token=…`, which opens a page where',
            'the user sets a new password. Requesting another link invalidates the previous one.',
            '',
            'Answers the same way whether or not the address has an account, so it cannot be used to discover',
            'registered emails — do not branch the UI on the response.',
        ].join('\n'),
    })
    @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.PASSWORD_RESET_CODE_SENT, undefined, [HttpStatus.TOO_MANY_REQUESTS])
    async forgotPassword(@Body() dto: ForgotPasswordDto) {
        await this.authService.forgotPassword(dto);
        return { data: { ok: true } };
    }

    @Public()
    @Post('reset-password')
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({
        summary: 'Set a new password using the emailed link token.',
        description: [
            'Step 2 of two. `token` is the `token` query parameter from the reset link — it is single use and',
            'expires (`PASSWORD_RESET_TTL_SECONDS`, 30 minutes by default).',
            '',
            'The bundled page at `/reset-password` already calls this; you only need it directly if you build',
            'your own reset screen and point `PASSWORD_RESET_URL` at it.',
            '',
            'On success every session for the account is revoked, so send the user to the login screen.',
            'No tokens are returned.',
        ].join('\n'),
    })
    @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.PASSWORD_RESET_SUCCESS, undefined, [
        HttpStatus.BAD_REQUEST,
        HttpStatus.NOT_FOUND,
        HttpStatus.TOO_MANY_REQUESTS,
    ])
    async resetPassword(@Body() dto: ResetPasswordDto) {
        await this.authService.resetPassword(dto);
        return { data: { ok: true } };
    }

    @Post('change-password')
    @ApiOperation({ summary: 'Change the password and log every device out.' })
    @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.PASSWORD_CHANGED, undefined, [HttpStatus.UNAUTHORIZED])
    async changePassword(@CurrentUser() user: JwtUser, @Body() dto: ChangePasswordDto) {
        await this.authService.changePassword(user.userId, dto);
        return { data: { ok: true } };
    }
}
