import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { MESSAGE_CODE } from '../../common/constants/message-code.enum';
import { Permission, permissionsFor } from '../../common/constants/permission.enum';
import { paginate, PaginatedResult } from '../../common/dtos/pagination.query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { User } from '../../database/entities/user.entity';
import { OtpPurpose, Role, UserStatus } from '../../common/constants/enum';
import { OtpService } from '../otp/otp.service';
import { AdminListUsersQueryDto } from './dto/admin-list-users.query.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

/** A user plus what it may do. */
export interface UserProfileView extends User {
    permissions: Permission[];
}

export interface CreateUserInput {
    email: string;
    username: string;
    passwordHash: string;
    name?: string | null;
    phone?: string | null;
    termsAcceptedAt?: Date | null;
}

/**
 * The only place that reads or writes the users table. Password material is
 * behind explicit *WithPassword methods, because User.passwordHash is
 * `select: false` — an ordinary find() can never return it.
 */
@Injectable()
export class UsersService {
    constructor(
        @InjectRepository(User)
        private readonly userRepo: Repository<User>,
        private readonly otpService: OtpService,
    ) {}

    findById(id: string): Promise<User | null> {
        return this.userRepo.findOne({ where: { id } });
    }

    async findByIdOrFail(id: string): Promise<User> {
        const user = await this.findById(id);
        if (!user) throw new AppException(MESSAGE_CODE.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
        return user;
    }

    findByEmail(email: string): Promise<User | null> {
        return this.userRepo.findOne({ where: { email } });
    }

    async existsByEmail(email: string): Promise<boolean> {
        return (await this.userRepo.count({ where: { email } })) > 0;
    }

    /** Live accounts only. `username` must already be normalized (lowercase). */
    findByUsername(username: string): Promise<User | null> {
        return this.userRepo.findOne({ where: { username } });
    }

    /**
     * Whether a live account other than `exceptId` holds this username. An
     * unverified account counts: it holds its name until it is deleted.
     */
    async isUsernameTaken(username: string, exceptId?: string): Promise<boolean> {
        const where = exceptId ? { username, id: Not(exceptId) } : { username };
        return (await this.userRepo.count({ where })) > 0;
    }

    async assertUsernameAvailable(username: string, exceptId?: string): Promise<void> {
        if (await this.isUsernameTaken(username, exceptId)) throw new AppException(MESSAGE_CODE.USERNAME_TAKEN, HttpStatus.CONFLICT);
    }

    // Used by login only. addSelect pulls in the column that is otherwise hidden.
    findByEmailWithPassword(email: string): Promise<User | null> {
        return this.userRepo.createQueryBuilder('user').addSelect('user.passwordHash').where('user.email = :email', { email }).getOne();
    }

    findByIdWithPassword(id: string): Promise<User | null> {
        return this.userRepo.createQueryBuilder('user').addSelect('user.passwordHash').where('user.id = :id', { id }).getOne();
    }

    create(input: CreateUserInput): Promise<User> {
        return this.userRepo.save(
            this.userRepo.create({
                email: input.email,
                username: input.username,
                passwordHash: input.passwordHash,
                name: input.name ?? null,
                phone: input.phone ?? null,
                termsAcceptedAt: input.termsAcceptedAt ?? null,
            }),
        );
    }

    /**
     * Partial update — anything absent from the body is left alone.
     *
     * **email** is not just data: it is the login identity. Changing it takes the account back
     *     to unverified and sends a code to the NEW address — see
     *     `changeEmail()`.
     */
    async updateProfile(id: string, dto: UpdateProfileDto): Promise<UserProfileView> {
        const user = await this.findByIdOrFail(id);

        const { email, username, ...profile } = dto;
        Object.assign(user, profile);

        if (username && username !== user.username) {
            await this.assertUsernameAvailable(username, id);
            user.username = username;
        }
        if (email && email !== user.email) await this.changeEmail(user, email);

        await this.userRepo.save(user);
        return this.findViewOrFail(id);
    }

    /**
     * Point the account at a new address.
     *
     * Mutates `user` rather than saving — the caller persists it, so the whole
     * update is one write.
     *
     * The address is NOT trusted on the strength of being typed in: the account
     * drops back to unverified and a code goes to the new mailbox. Until that
     * code is confirmed the user cannot log in again, though their current
     * token keeps working until it expires.
     */
    private async changeEmail(user: User, email: string): Promise<void> {
        // Taking over an address someone else already registered would hand
        // them a login to this account.
        const taken = await this.userRepo.findOne({ where: { email } });
        if (taken) throw new AppException(MESSAGE_CODE.EMAIL_ALREADY_REGISTERED, HttpStatus.CONFLICT);

        user.email = email;
        user.emailVerified = false;
        await this.otpService.issue({ email, purpose: OtpPurpose.EMAIL_VERIFICATION, userId: user.id });
    }

    async findViewOrFail(id: string): Promise<UserProfileView> {
        const user = await this.userRepo.findOne({ where: { id } });
        if (!user) throw new AppException(MESSAGE_CODE.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
        return this.toView(user);
    }

    private toView(user: User): UserProfileView {
        return { ...user, permissions: [...permissionsFor(user.role)] };
    }

    // ── admin ───────────────────────────────────────────────────────────
    // Reached only through routes gated by USERS_READ / USERS_MANAGE. Who may
    // call is PermissionsGuard's decision; the rules here keep the data sane.

    async listForAdmin(query: AdminListUsersQueryDto): Promise<PaginatedResult<UserProfileView>> {
        // Aliased `u`, not `user`: USER is a reserved word in Postgres.
        const qb = this.userRepo.createQueryBuilder('u').where('u.deleted_at IS NULL');

        if (query.q) qb.andWhere('(u.email ILIKE :q OR u.name ILIKE :q)', { q: `%${query.q}%` });
        if (query.role) qb.andWhere('u.role = :role', { role: query.role });
        if (query.status) qb.andWhere('u.status = :status', { status: query.status });

        const total = await qb.getCount();
        qb.orderBy('u.created_at', 'DESC').addOrderBy('u.id', 'ASC').offset(query.skip).limit(query.limit);
        const users = await qb.getMany();
        return paginate(
            users.map((user) => this.toView(user)),
            total,
            query,
        );
    }

    /**
     * Change another account's role. Your own is refused — an admin who
     * demotes themselves by mistake has nobody left to undo it — and so is
     * demoting the last active admin.
     */
    async setRole(actorId: string, id: string, role: Role): Promise<UserProfileView> {
        if (actorId === id) throw new AppException(MESSAGE_CODE.CANNOT_MODIFY_SELF, HttpStatus.BAD_REQUEST);
        const user = await this.findByIdOrFail(id);

        if (user.role !== role) {
            if (user.role === Role.ADMIN && user.status === UserStatus.ACTIVE) await this.assertAnotherActiveAdmin(id);
            await this.userRepo.update({ id }, { role });
        }
        return this.findViewOrFail(id);
    }

    /**
     * Suspend, deactivate or reactivate another account. Ending its sessions is
     * the caller's job (TokenService lives in AuthModule, which imports this
     * one). JwtStrategy already refuses a non-active account on every request.
     */
    async setStatus(actorId: string, id: string, status: UserStatus): Promise<UserProfileView> {
        if (actorId === id) throw new AppException(MESSAGE_CODE.CANNOT_MODIFY_SELF, HttpStatus.BAD_REQUEST);
        const user = await this.findByIdOrFail(id);

        if (user.status !== status) {
            if (user.role === Role.ADMIN && user.status === UserStatus.ACTIVE) await this.assertAnotherActiveAdmin(id);
            await this.userRepo.update({ id }, { status });
        }
        return this.findViewOrFail(id);
    }

    private async assertAnotherActiveAdmin(exceptId: string): Promise<void> {
        const others = await this.userRepo.count({ where: { role: Role.ADMIN, status: UserStatus.ACTIVE, id: Not(exceptId) } });
        if (!others) throw new AppException(MESSAGE_CODE.LAST_ADMIN, HttpStatus.CONFLICT);
    }

    async setPassword(id: string, passwordHash: string): Promise<void> {
        await this.userRepo.update({ id }, { passwordHash });
    }

    /** Overwrite the profile fields a repeated signup attempt supplied. */
    async applySignupDetails(id: string, details: Pick<CreateUserInput, 'name' | 'phone' | 'username'> & { termsAcceptedAt: Date }): Promise<void> {
        await this.userRepo.update(
            { id },
            {
                username: details.username,
                name: details.name ?? null,
                phone: details.phone ?? null,
                termsAcceptedAt: details.termsAcceptedAt,
            },
        );
    }

    async markEmailVerified(id: string): Promise<void> {
        await this.userRepo.update({ id }, { emailVerified: true });
    }

    async touchLastLogin(id: string): Promise<void> {
        await this.userRepo.update({ id }, { lastLoginAt: new Date() });
    }

    // Soft delete: the row stays for referential integrity (rows that
    // point at the account keep resolving) but stops matching every find().
    async softDelete(id: string): Promise<void> {
        await this.userRepo.softDelete({ id });
    }
}
