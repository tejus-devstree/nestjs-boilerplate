import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { OtpPurpose } from '../../common/constants/enum';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

/**
 * A one-time code issued to an email address.
 *
 * Only the code's HMAC is stored, so a database dump does not hand out working
 * codes. The row is the whole state machine: how many wrong guesses have been
 * made, how many resends, when it expires, and whether it has been used.
 *
 * Keyed on the email rather than on a request id handed back to the client, so
 * a user who registers on one device and verifies on another — or who returns
 * days later — can still complete verification.
 */
@Entity('otp_verifications')
@Index('IDX_otp_email_purpose', ['email', 'purpose'])
export class OtpVerification extends BaseEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', length: 255 })
    email: string;

    @Column({ type: 'varchar', length: 30 })
    purpose: OtpPurpose;

    @Column({ name: 'code_hash', type: 'varchar', length: 255 })
    codeHash: string;

    @Column({ name: 'user_id', type: 'uuid', nullable: true })
    userId: string | null;

    @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'user_id' })
    user: User | null;

    @Column({ name: 'expires_at', type: 'timestamptz' })
    expiresAt: Date;

    /** Wrong guesses so far. At maxAttempts the code is dead — resend required. */
    @Column({ type: 'int', default: 0 })
    attempts: number;

    @Column({ name: 'max_attempts', type: 'int', default: 5 })
    maxAttempts: number;

    @Column({ name: 'resend_count', type: 'int', default: 0 })
    resendCount: number;

    @Column({ name: 'last_sent_at', type: 'timestamptz' })
    lastSentAt: Date;

    @Column({ name: 'consumed_at', type: 'timestamptz', nullable: true })
    consumedAt: Date | null;
}
