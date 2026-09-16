// Domain-wide enums. Values are the strings persisted in Postgres, so treat
// them as part of the schema — renaming one needs a migration.

export enum Role {
    USER = 'user',
    ADMIN = 'admin',
}

export enum UserStatus {
    ACTIVE = 'active',
    INACTIVE = 'inactive',
    SUSPENDED = 'suspended',
}

export enum DeviceType {
    ANDROID = 'android',
    IOS = 'ios',
    WEB = 'web',
    DESKTOP = 'desktop',
}

export enum RevokeReason {
    LOGOUT = 'logout',
    LOGOUT_ALL = 'logout_all',
    EXPIRED = 'expired',
    ADMIN = 'admin',
}

// What an emailed one-time code is for. Stored on the row, and checked at
// verification time so a code minted for one purpose cannot satisfy another.
export enum OtpPurpose {
    EMAIL_VERIFICATION = 'email_verification',
    PASSWORD_RESET = 'password_reset',
}

// Selects the concrete MailService binding at boot (MAIL_DRIVER).
export enum MailDriver {
    LOG = 'log',
    SMTP = 'smtp',
}

// Lifecycle of a master-data row. An inactive row stays readable (old records
// still point at it) but drops out of GET /master/<path>/options, so pickers
// stop offering it.
export enum MasterStatus {
    ACTIVE = 'active',
    INACTIVE = 'inactive',
}
