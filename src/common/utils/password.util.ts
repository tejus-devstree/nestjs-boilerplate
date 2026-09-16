import { compare, hash } from 'bcryptjs';

// Cost factor. 10 is the bcrypt default and ~100ms on modern hardware — raise
// it, don't lower it. Existing hashes keep their own cost embedded, so a change
// here applies to new/rotated passwords only.
const SALT_ROUNDS = 10;

export const hashPassword = (plain: string): Promise<string> => hash(plain, SALT_ROUNDS);

export const verifyPassword = (plain: string, passwordHash: string): Promise<boolean> => compare(plain, passwordHash);
