import * as Joi from 'joi';

// Boot-time contract for the environment. ConfigModule applies this before any
// provider is constructed — a bad value stops the process with a clear message
// instead of surfacing as an undefined deep inside a service.
export const validationSchema = Joi.object({
    NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
    PORT: Joi.number().default(3000),
    API_PREFIX: Joi.string().default('api/v1'),

    DB_HOST: Joi.string().default('localhost'),
    DB_PORT: Joi.number().default(5432),
    DB_USER: Joi.string().default('app'),
    DB_PASSWORD: Joi.string().default('app'),
    DB_NAME: Joi.string().default('app'),
    DB_MIGRATIONS_RUN: Joi.boolean().default(true),
    DB_LOGGING: Joi.boolean().default(false),

    // Must be overridden in production — the default is a dev placeholder.
    JWT_SECRET: Joi.string().min(16).default('dev-jwt-secret-change-me'),
    JWT_ACCESS_TTL: Joi.string().default('15m'),
    JWT_REFRESH_TTL: Joi.string().default('30d'),

    OTP_LENGTH: Joi.number().min(4).max(10).default(6),
    OTP_TTL_SECONDS: Joi.number().default(300),
    OTP_MAX_ATTEMPTS: Joi.number().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: Joi.number().default(60),
    OTP_RESEND_MAX_PER_WINDOW: Joi.number().default(5),
    OTP_SECRET: Joi.string().min(16).default('dev-otp-secret-change-me'),
    // Pins every emailed code to this value. Allowed in every environment,
    // production included, by explicit choice — so the only thing standing
    // between a known email address and its account is that the deployment does
    // not set this. OtpService logs an error on every boot while it is on.
    OTP_STATIC_CODE: Joi.string()
        .pattern(/^\d{4,10}$/)
        .optional(),

    PASSWORD_RESET_URL: Joi.string().uri().default('http://localhost:3000/reset-password'),
    PASSWORD_RESET_TTL_SECONDS: Joi.number().default(1800),

    // Outbound email. The host is required only for the 'smtp' driver — with
    // 'log' there is no server to connect to. User/pass stay optional: some
    // relays accept unauthenticated mail from trusted hosts.
    MAIL_DRIVER: Joi.string().valid('log', 'smtp').default('log'),
    MAIL_FROM: Joi.string().default('App <no-reply@example.com>'),
    SMTP_HOST: Joi.when('MAIL_DRIVER', {
        is: 'smtp',
        then: Joi.string().hostname().required(),
        otherwise: Joi.string().allow('').default(''),
    }),
    SMTP_PORT: Joi.number().port().default(587),
    SMTP_SECURE: Joi.boolean().default(false),
    SMTP_USER: Joi.string().allow('').default(''),
    SMTP_PASS: Joi.string().allow('').default(''),

    THROTTLE_TTL_MS: Joi.number().default(60000),
    THROTTLE_LIMIT: Joi.number().default(120),
});
