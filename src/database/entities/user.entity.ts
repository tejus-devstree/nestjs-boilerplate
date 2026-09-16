import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { Role, UserStatus } from '../../common/constants/enum';
import { BaseEntity } from './base.entity';

@Entity('users')
export class User extends BaseEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    // Login identifier. Unique among live rows only, so a deleted account's
    // address can be reused.
    @Index('UQ_users_email', { unique: true, where: 'deleted_at IS NULL' })
    @Column({ type: 'varchar', length: 255 })
    email: string;

    // The handle people type to find each other. Stored lowercase (see username.constant.ts) and unique
    // among live rows, like `email`.
    @Index('UQ_users_username', { unique: true, where: 'deleted_at IS NULL' })
    @Column({ type: 'varchar', length: 30 })
    username: string;

    // select:false — never loaded unless a query asks for it explicitly, so it
    // cannot leak through a `find()` that gets serialized.
    @Column({ name: 'password_hash', type: 'varchar', length: 255, select: false })
    passwordHash: string;

    @Column({ type: 'varchar', length: 150, nullable: true })
    name: string | null;

    // Optional at signup, and deliberately NOT unique: there is no phone
    // verification yet, so a uniqueness constraint would only let someone
    // squat a number they do not own. Add it with the verification flow.
    @Column({ type: 'varchar', length: 20, nullable: true })
    phone: string | null;

    @Column({ type: 'text', nullable: true })
    bio: string | null;

    // False until the emailed code is verified. An unverified account exists
    // and holds a password, but cannot obtain tokens.
    @Column({ name: 'email_verified', type: 'boolean', default: false })
    emailVerified: boolean;

    @Column({ type: 'varchar', length: 20, default: UserStatus.ACTIVE })
    status: UserStatus;

    @Column({ type: 'varchar', length: 20, default: Role.USER })
    role: Role;

    // When the user agreed to the Terms and Privacy Policy. A timestamp rather
    // than a boolean, because the question later is *which version* they
    // agreed to, and that is answered by when.
    @Column({ name: 'terms_accepted_at', type: 'timestamptz', nullable: true })
    termsAcceptedAt: Date | null;

    @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
    lastLoginAt: Date | null;
}
