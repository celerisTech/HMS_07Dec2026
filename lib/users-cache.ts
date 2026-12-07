// In-memory cache for users list (15s TTL)
let usersListCache: { data: any; expiry: number } | null = null;

export function getUsersCache() {
    const now = Date.now();
    if (usersListCache && usersListCache.expiry > now) {
        return usersListCache.data;
    }
    return null;
}

export function setUsersCache(data: any) {
    usersListCache = { data, expiry: Date.now() + 15000 };
}

export function invalidateUsersCache() {
    usersListCache = null;
}
