import { Role } from './enum';

// What a caller may do beyond their own rows. Routes check these, never a role:
// a role is only a named bundle of permissions, so adding one is an edit to the
// map below and no route changes. The values reach clients on GET /users/me,
// so renaming one is an API change.
export enum Permission {
    MASTER_READ = 'master:read',
    MASTER_WRITE = 'master:write',
    USERS_READ = 'users:read',
    USERS_MANAGE = 'users:manage',
}

// A plain user may read master data (pickers need it) and nothing else here:
// everything else they do is on rows they own, and ownership is checked in the
// services, not by permission.
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
    [Role.USER]: [Permission.MASTER_READ],
    [Role.ADMIN]: Object.values(Permission),
};

export function permissionsFor(role: Role): readonly Permission[] {
    return ROLE_PERMISSIONS[role] ?? [];
}
