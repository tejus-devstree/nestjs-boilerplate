// Every env var is read HERE and nowhere else. Services read typed values via
// ConfigService.get('section.key') — never process.env directly. Shapes are
// validated at boot by env.validation.ts, so a missing/garbage value fails the
// container start rather than the first request that needs it.
export default () => ({
    port: parseInt(process.env.PORT ?? '3000', 10),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    apiPrefix: process.env.API_PREFIX ?? 'api/v1',

    database: {
        host: process.env.DB_HOST ?? 'localhost',
        port: parseInt(process.env.DB_PORT ?? '5432', 10),
        username: process.env.DB_USER ?? 'app',
        password: process.env.DB_PASSWORD ?? 'app',
        name: process.env.DB_NAME ?? 'app',
        // Run pending migrations on boot. Fine for a single-instance MVP; turn
        // it off and run `pnpm migration:run` as a deploy step once there is
        // more than one replica racing to migrate.
        migrationsRun: process.env.DB_MIGRATIONS_RUN !== 'false',
        logging: process.env.DB_LOGGING === 'true',
    },

    jwt: {
        // HS256 with a shared secret: this is a single service that both signs
        // and verifies. Move to an ES256 keypair + JWKS only when a second
        // service needs to verify tokens it cannot sign.
        secret: process.env.JWT_SECRET ?? 'dev-jwt-secret-change-me',
        accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
        // Refresh tokens are opaque random strings, not JWTs — only their hash
        // is stored, so the DB row is the sole source of truth.
        refreshTtl: process.env.JWT_REFRESH_TTL ?? '30d',
    },

    // Emailed one-time codes for email verification.
    otp: {
        length: parseInt(process.env.OTP_LENGTH ?? '6', 10),
        ttlSeconds: parseInt(process.env.OTP_TTL_SECONDS ?? '300', 10),
        maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS ?? '5', 10),
        resendCooldownSeconds: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? '60', 10),
        resendMaxPerWindow: parseInt(process.env.OTP_RESEND_MAX_PER_WINDOW ?? '5', 10),
        // Codes are stored as an HMAC keyed with this. Rotating it invalidates
        // every code in flight, which is a safe thing to do.
        secret: process.env.OTP_SECRET ?? 'dev-otp-secret-change-me',
        // When set, every emailed code IS this value, so the signup flow can be
        // walked without reading the mail log. Honoured in every environment,
        // production included. With this on, anyone who knows an address can
        // verify it and take the account — leave it unset in any deployment
        // that real users reach.
        staticCode: process.env.OTP_STATIC_CODE || null,
    },

    // Password reset happens over a link, not a code: the user clicks through
    // to a page rather than copying digits.
    passwordReset: {
        // Where the emailed link points. Defaults to this API's own page;
        // point it at the web app once that screen exists.
        url: process.env.PASSWORD_RESET_URL ?? 'http://localhost:3000/reset-password',
        // Longer than a login code — the link has to survive mail delivery and
        // a user who reads their inbox an hour later.
        ttlSeconds: parseInt(process.env.PASSWORD_RESET_TTL_SECONDS ?? '1800', 10),
    },

    // Outbound email — see modules/mail. 'log' writes messages to the server
    // log and needs no account; 'smtp' sends them through an SMTP server.
    mail: {
        driver: process.env.MAIL_DRIVER ?? 'log',
        // Sender address. Must be one the SMTP account is allowed to send as,
        // or the server rejects the message (or it lands in spam).
        from: process.env.MAIL_FROM ?? 'App <no-reply@example.com>',
        smtp: {
            host: process.env.SMTP_HOST ?? '',
            port: parseInt(process.env.SMTP_PORT ?? '587', 10),
            // true for port 465 (implicit TLS); false for 587 (STARTTLS).
            secure: (process.env.SMTP_SECURE ?? 'false') === 'true',
            user: process.env.SMTP_USER ?? '',
            pass: process.env.SMTP_PASS ?? '',
        },
    },

    throttle: {
        ttl: parseInt(process.env.THROTTLE_TTL_MS ?? '60000', 10),
        limit: parseInt(process.env.THROTTLE_LIMIT ?? '120', 10),
    },
});
