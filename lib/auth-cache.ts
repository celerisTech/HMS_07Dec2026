// Global bounded in-memory cache for auth user profiles (60s TTL, max 1000 entries)
const authCache = new Map<string, { data: any; expiry: number }>();
const MAX_AUTH_CACHE_ENTRIES = 1000;

export function getCachedAuth(userId: string) {
    const now = Date.now();
    const cached = authCache.get(userId);
    if (cached && cached.expiry > now) {
        return cached.data;
    }
    if (cached) {
        authCache.delete(userId);
    }
    return null;
}

export function setCachedAuth(userId: string, data: any) {
    const now = Date.now();
    if (authCache.has(userId)) {
        authCache.delete(userId);
    } else if (authCache.size >= MAX_AUTH_CACHE_ENTRIES) {
        const oldestKey = authCache.keys().next().value;
        if (oldestKey !== undefined) {
            authCache.delete(oldestKey);
        }
    }
    authCache.set(userId, { data, expiry: now + 60000 });
}

export function invalidateAuthCache(userId?: string) {
    if (userId) authCache.delete(userId);
    else authCache.clear();
}
