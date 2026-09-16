import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { DeviceType, RevokeReason } from '../../common/constants/enum';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

/**
 * One row per logged-in device. Holds the SHA-256 hash of the refresh token —
 * never the token itself — which makes this table the single source of truth
 * for "is this session still valid", and gives logout/logout-all something
 * concrete to revoke.
 */
@Entity('sessions')
export class Session extends BaseEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index('IDX_sessions_user_id')
    @Column({ name: 'user_id', type: 'uuid' })
    userId: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Index('IDX_sessions_refresh_token_hash')
    @Column({ name: 'refresh_token_hash', type: 'varchar', length: 255, nullable: true })
    refreshTokenHash: string | null;

    // Client-supplied stable device id. A second login from the same device
    // updates this row instead of piling up sessions.
    @Column({ name: 'device_id', type: 'varchar', length: 255, nullable: true })
    deviceId: string | null;

    @Column({ name: 'device_name', type: 'varchar', length: 255, nullable: true })
    deviceName: string | null;

    @Column({ name: 'device_type', type: 'varchar', length: 20, nullable: true })
    deviceType: DeviceType | null;

    @Column({ name: 'app_version', type: 'varchar', length: 50, nullable: true })
    appVersion: string | null;

    // Push target for the future proximity notifications.
    @Column({ name: 'push_token', type: 'varchar', length: 500, nullable: true })
    pushToken: string | null;

    @Column({ name: 'ip_address', type: 'varchar', length: 45, nullable: true })
    ipAddress: string | null;

    @Column({ name: 'user_agent', type: 'text', nullable: true })
    userAgent: string | null;

    @Column({ name: 'last_activity_at', type: 'timestamptz', nullable: true })
    lastActivityAt: Date | null;

    @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
    expiresAt: Date | null;

    @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
    revokedAt: Date | null;

    @Column({ name: 'revoke_reason', type: 'varchar', length: 50, nullable: true })
    revokeReason: RevokeReason | null;

    @Column({ name: 'is_logged_in', type: 'boolean', default: true })
    isLoggedIn: boolean;
}
