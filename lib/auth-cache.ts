// Global in-memory cache for auth user profiles (60s TTL)
const authCache = new Map<string, { data: any; expiry: number }>();

export function getCachedAuth(userId: string) {
    const now = Date.now();
    const cached = authCache.get(userId);
    if (cached && cached.expiry > now) {
        return cached.data;
    }
    return null;
}

export function setCachedAuth(userId: string, data: any) {
    const now = Date.now();
    authCache.set(userId, { data, expiry: now + 60000 });
}

export function invalidateAuthCache(userId?: string) {
    if (userId) authCache.delete(userId);
    else authCache.clear();
}
