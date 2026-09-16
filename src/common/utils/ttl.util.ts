// "15m" / "30d" / "3600" -> seconds. Used to turn the JWT TTL config strings
// into concrete expiry timestamps for session rows.
export function ttlToSeconds(ttl: string): number {
    const m = /^(\d+)([smhd])$/.exec(ttl.trim());
    if (!m) return parseInt(ttl, 10) || 0;
    const n = parseInt(m[1], 10);
    return n * { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as 's' | 'm' | 'h' | 'd'];
}
