// The handle people type to find each other. Stored lowercase, so uniqueness
// and lookup are plain equality — every DTO lowercases before it validates.

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;

// a–z, 0–9, `_` and `.`, 3–30 long. No leading or trailing dot and no `..`, so
// a handle never reads as a domain or a path. AddUsernames1757000011000 derives
// the backfilled names by the same rules — keep the two in step.
export const USERNAME_PATTERN = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9_.]{3,30}$/;

export const USERNAME_RULE_MESSAGE = 'username must be 3–30 characters of a–z, 0–9, "_" or ".", and cannot start or end with "." or contain ".."';

/** Trim, lowercase, and drop one leading `@` — people paste handles as `@name`. */
export const normalizeUsername = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/^@/, '').toLowerCase() : value);
