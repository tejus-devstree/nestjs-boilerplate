import 'reflect-metadata';
import { Not } from 'typeorm';
import { Role, UserStatus } from '../common/constants/enum';
import dataSource from '../database/data-source';
import { User } from '../database/entities/user.entity';

/**
 * Grant or remove admin from the command line. This is how the first admin
 * exists: the HTTP route that changes a role itself needs an admin.
 *
 *   pnpm user:role jane@example.com admin
 *   pnpm user:role jane@example.com user
 *
 * Uses the migration data-source rather than booting Nest, so it needs only the
 * DB_* variables. Takes effect on the user's next request — JwtStrategy
 * re-reads the role every time, so no new token is needed.
 */
async function main(): Promise<void> {
    const [rawEmail, rawRole] = process.argv.slice(2);
    const roles = Object.values(Role) as string[];
    if (!rawEmail || !rawRole || !roles.includes(rawRole)) {
        console.error(`Usage: pnpm user:role <email> <${roles.join('|')}>`);
        process.exitCode = 1;
        return;
    }
    const role = rawRole as Role;

    await dataSource.initialize();
    try {
        const users = dataSource.getRepository(User);
        const user = await users.findOne({ where: { email: rawEmail.trim().toLowerCase() } });
        if (!user) throw new Error(`No account for ${rawEmail}.`);
        if (!user.emailVerified) throw new Error(`${user.email} has not verified their email yet.`);
        if (user.role === role) {
            console.log(`${user.email} is already ${role}.`);
            return;
        }

        // Same rule as the admin API: never leave the app without an active admin.
        if (user.role === Role.ADMIN && user.status === UserStatus.ACTIVE) {
            const others = await users.count({ where: { role: Role.ADMIN, status: UserStatus.ACTIVE, id: Not(user.id) } });
            if (!others) throw new Error(`${user.email} is the last active admin. Promote someone else first.`);
        }

        await users.update({ id: user.id }, { role });
        console.log(`${user.email}: ${user.role} -> ${role}`);
    } finally {
        await dataSource.destroy();
    }
}

void main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
