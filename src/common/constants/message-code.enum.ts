// Stable message codes. Handlers and exceptions carry the CODE; the response
// envelope resolves it to text here, so wording changes never touch a service.
//
// Localization: the resolver takes a `lang` today only as a placeholder — the
// map is English-only. To add a language, widen MESSAGES' value type to
// Record<lang, string> and pass the Accept-Language value (already parsed by
// @ClientContext) into getMessage().
export enum MESSAGE_CODE {
    // generic
    SUCCESS = 'SUCCESS',
    CREATED = 'CREATED',
    BAD_REQUEST = 'BAD_REQUEST',
    UNAUTHORIZED = 'UNAUTHORIZED',
    FORBIDDEN = 'FORBIDDEN',
    NOT_FOUND = 'NOT_FOUND',
    CONFLICT = 'CONFLICT',
    TOO_MANY_REQUESTS = 'TOO_MANY_REQUESTS',
    INTERNAL_ERROR = 'INTERNAL_ERROR',

    // auth
    REGISTER_SUCCESS = 'REGISTER_SUCCESS',
    LOGIN_SUCCESS = 'LOGIN_SUCCESS',
    INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
    EMAIL_ALREADY_REGISTERED = 'EMAIL_ALREADY_REGISTERED',
    TOKEN_REFRESHED = 'TOKEN_REFRESHED',
    EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED',
    EMAIL_ALREADY_VERIFIED = 'EMAIL_ALREADY_VERIFIED',
    EMAIL_VERIFIED = 'EMAIL_VERIFIED',
    OTP_SENT = 'OTP_SENT',
    OTP_RESENT = 'OTP_RESENT',
    OTP_INVALID = 'OTP_INVALID',
    OTP_EXPIRED = 'OTP_EXPIRED',
    OTP_TOO_MANY_ATTEMPTS = 'OTP_TOO_MANY_ATTEMPTS',
    OTP_RESEND_LIMIT = 'OTP_RESEND_LIMIT',
    OTP_COOLDOWN = 'OTP_COOLDOWN',
    SESSION_INVALID = 'SESSION_INVALID',
    LOGOUT_SUCCESS = 'LOGOUT_SUCCESS',
    LOGOUT_ALL_SUCCESS = 'LOGOUT_ALL_SUCCESS',
    PASSWORD_CHANGED = 'PASSWORD_CHANGED',
    PASSWORD_RESET_CODE_SENT = 'PASSWORD_RESET_CODE_SENT',
    PASSWORD_RESET_SUCCESS = 'PASSWORD_RESET_SUCCESS',
    RESET_LINK_INVALID = 'RESET_LINK_INVALID',
    RESET_LINK_EXPIRED = 'RESET_LINK_EXPIRED',
    ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED',

    // users
    PROFILE_FETCHED = 'PROFILE_FETCHED',
    PROFILE_UPDATED = 'PROFILE_UPDATED',
    ACCOUNT_DELETED = 'ACCOUNT_DELETED',
    USER_NOT_FOUND = 'USER_NOT_FOUND',
    USERNAME_TAKEN = 'USERNAME_TAKEN',

    // admin: users
    USERS_FETCHED = 'USERS_FETCHED',
    USER_FETCHED = 'USER_FETCHED',
    USER_ROLE_UPDATED = 'USER_ROLE_UPDATED',
    USER_STATUS_UPDATED = 'USER_STATUS_UPDATED',
    CANNOT_MODIFY_SELF = 'CANNOT_MODIFY_SELF',
    LAST_ADMIN = 'LAST_ADMIN',

    // infrastructure
    MAIL_SEND_FAILED = 'MAIL_SEND_FAILED',

    // master data — shared by every registered master
    MASTERS_FETCHED = 'MASTERS_FETCHED',
    MASTER_FETCHED = 'MASTER_FETCHED',
    MASTER_CREATED = 'MASTER_CREATED',
    MASTER_UPDATED = 'MASTER_UPDATED',
    MASTER_DELETED = 'MASTER_DELETED',
    MASTER_RESTORED = 'MASTER_RESTORED',
    MASTER_NOT_FOUND = 'MASTER_NOT_FOUND',
    MASTER_ALREADY_EXISTS = 'MASTER_ALREADY_EXISTS',
}

const MESSAGES: Record<string, string> = {
    [MESSAGE_CODE.SUCCESS]: 'Success.',
    [MESSAGE_CODE.CREATED]: 'Created.',
    [MESSAGE_CODE.BAD_REQUEST]: 'Invalid request.',
    [MESSAGE_CODE.UNAUTHORIZED]: 'Authentication required.',
    [MESSAGE_CODE.FORBIDDEN]: 'Access denied.',
    [MESSAGE_CODE.NOT_FOUND]: 'Resource not found.',
    [MESSAGE_CODE.CONFLICT]: 'Conflict.',
    [MESSAGE_CODE.TOO_MANY_REQUESTS]: 'Too many requests. Try again later.',
    [MESSAGE_CODE.INTERNAL_ERROR]: 'Internal server error.',

    [MESSAGE_CODE.REGISTER_SUCCESS]: 'Account created.',
    [MESSAGE_CODE.LOGIN_SUCCESS]: 'Login successful.',
    // Identical for an unknown email and a wrong password, on purpose: naming
    // which one was wrong turns this endpoint into an account-enumeration
    // oracle. Keep it vague.
    [MESSAGE_CODE.INVALID_CREDENTIALS]: 'Invalid credentials.',
    [MESSAGE_CODE.EMAIL_ALREADY_REGISTERED]: 'Email address already registered.',
    [MESSAGE_CODE.TOKEN_REFRESHED]: 'Session refreshed.',
    // Deliberately does not promise a new code: login re-sends on a cooldown,
    // so within a minute of the last one nothing is actually sent — and the
    // code already in the user's inbox is still valid.
    [MESSAGE_CODE.EMAIL_NOT_VERIFIED]: 'Email address not verified.',
    [MESSAGE_CODE.EMAIL_ALREADY_VERIFIED]: 'Email address already verified.',
    [MESSAGE_CODE.EMAIL_VERIFIED]: 'Email address verified.',
    [MESSAGE_CODE.OTP_SENT]: 'Verification code sent.',
    [MESSAGE_CODE.OTP_RESENT]: 'Verification code resent.',
    // Same text for "no code pending" and "wrong code", so the endpoint cannot
    // be used to probe which addresses have a verification in flight.
    [MESSAGE_CODE.OTP_INVALID]: 'Invalid or expired verification code.',
    [MESSAGE_CODE.OTP_EXPIRED]: 'Verification code expired.',
    [MESSAGE_CODE.OTP_TOO_MANY_ATTEMPTS]: 'Too many failed attempts. Request a new code.',
    [MESSAGE_CODE.OTP_RESEND_LIMIT]: 'Resend limit reached. Try again later.',
    [MESSAGE_CODE.OTP_COOLDOWN]: 'A code was sent recently. Try again shortly.',
    [MESSAGE_CODE.SESSION_INVALID]: 'Session expired or revoked.',
    [MESSAGE_CODE.LOGOUT_SUCCESS]: 'Logged out.',
    [MESSAGE_CODE.LOGOUT_ALL_SUCCESS]: 'Logged out of all devices.',
    [MESSAGE_CODE.PASSWORD_CHANGED]: 'Password changed.',
    // Says nothing about whether the address exists — same reasoning as
    // INVALID_CREDENTIALS.
    [MESSAGE_CODE.PASSWORD_RESET_CODE_SENT]: 'If an account exists for that email, a reset link has been sent.',
    [MESSAGE_CODE.RESET_LINK_INVALID]: 'Invalid or already used reset link.',
    [MESSAGE_CODE.RESET_LINK_EXPIRED]: 'Reset link expired.',
    [MESSAGE_CODE.PASSWORD_RESET_SUCCESS]: 'Password reset.',
    [MESSAGE_CODE.ACCOUNT_SUSPENDED]: 'This account is not active. Contact support.',

    [MESSAGE_CODE.PROFILE_FETCHED]: 'Profile retrieved.',
    [MESSAGE_CODE.PROFILE_UPDATED]: 'Profile updated.',
    [MESSAGE_CODE.ACCOUNT_DELETED]: 'Account deleted.',
    [MESSAGE_CODE.USER_NOT_FOUND]: 'User not found.',
    [MESSAGE_CODE.USERNAME_TAKEN]: 'That username is already taken.',

    [MESSAGE_CODE.USERS_FETCHED]: 'Users retrieved.',
    [MESSAGE_CODE.USER_FETCHED]: 'User retrieved.',
    [MESSAGE_CODE.USER_ROLE_UPDATED]: 'Role updated.',
    [MESSAGE_CODE.USER_STATUS_UPDATED]: 'Account status updated.',
    [MESSAGE_CODE.CANNOT_MODIFY_SELF]: 'You cannot change your own role or status.',
    [MESSAGE_CODE.LAST_ADMIN]: 'At least one active admin must remain.',

    [MESSAGE_CODE.MAIL_SEND_FAILED]: 'Unable to send email. Try again later.',

    [MESSAGE_CODE.MASTERS_FETCHED]: 'Records retrieved.',
    [MESSAGE_CODE.MASTER_FETCHED]: 'Record retrieved.',
    [MESSAGE_CODE.MASTER_CREATED]: 'Record created.',
    [MESSAGE_CODE.MASTER_UPDATED]: 'Record updated.',
    [MESSAGE_CODE.MASTER_DELETED]: 'Record deleted.',
    [MESSAGE_CODE.MASTER_RESTORED]: 'Record restored.',
    [MESSAGE_CODE.MASTER_NOT_FOUND]: 'Record not found.',
    [MESSAGE_CODE.MASTER_ALREADY_EXISTS]: 'A record with that name already exists.',
};

// Resolve a code to text. Anything unregistered passes through unchanged, so a
// plain human-written message can be thrown without inventing a code for it.
export function getMessage(code: string): string {
    return MESSAGES[code] ?? code;
}
