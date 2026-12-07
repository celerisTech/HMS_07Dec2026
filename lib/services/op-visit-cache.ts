// In-memory cache for OP visits and OP stats

const opVisitsCache = new Map<string, { data: any; expiry: number }>();
const opStatsCache = new Map<string, { data: any; expiry: number }>();

export function getCachedOpVisits(key: string) {
    const cached = opVisitsCache.get(key);
    if (cached && cached.expiry > Date.now()) {
        return cached.data;
    }
    return null;
}

export function setCachedOpVisits(key: string, data: any, ttlMs: number = 10000) {
    opVisitsCache.set(key, { data, expiry: Date.now() + ttlMs });
}

export function invalidateOpVisitsCache() {
    opVisitsCache.clear();
}

export function getCachedOpStats(key: string) {
    const cached = opStatsCache.get(key);
    if (cached && cached.expiry > Date.now()) {
        return cached.data;
    }
    return null;
}

export function setCachedOpStats(key: string, data: any, ttlMs: number = 15000) {
    opStatsCache.set(key, { data, expiry: Date.now() + ttlMs });
}

export function invalidateOpStatsCache() {
    opStatsCache.clear();
}
