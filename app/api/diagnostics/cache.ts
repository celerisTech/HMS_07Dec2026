import { serverCache } from '@/lib/services/server-cache.service';

// Centralized L1/Redis cache for diagnostics orders (10-second TTL)
let cacheData: any = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 10000;

export function getCachedDiagnostics(forceFresh = false) {
    const now = Date.now();
    if (!forceFresh && cacheData && (now - lastCacheTime < CACHE_TTL_MS)) {
        return cacheData;
    }
    return null;
}

export function setCachedDiagnostics(data: any) {
    cacheData = data;
    lastCacheTime = Date.now();
}

export function invalidateDiagnosticsCache() {
    cacheData = null;
    lastCacheTime = 0;
    serverCache.invalidatePrefix('diagnostics:');
    serverCache.invalidatePrefix('op:');
    serverCache.invalidatePrefix('ip:');
}
