/**
 * Unified Two-Tier Server-Side SWR Cache (L1 In-Memory + L2 Redis) + Stampede Protection.
 *
 * Features:
 * - Hospital-scoped, versioned Redis keys (`hms:v1:{hospital}:{ns}:v{ver}:{key}`)
 * - O(1) namespace/prefix invalidation via Redis version counter (`INCR`) without `KEYS *`
 * - Two-tier stampede prevention: in-process single-flight Map + Redis `SET NX PX` lock
 * - Automatic circuit-breaker fallback to L1 bounded LRU when Redis is offline/unconfigured
 * - Automatic invalidation on mutating API calls via `withAuth()`
 */

import { redisClient, getHospitalCacheScope } from '@/lib/redis';
import { ipServerCache } from './ip-cache.service';

interface CacheEntry<T> {
    data: T;
    fetchedAt: number;
    freshTtlMs: number;
    staleTtlMs: number;
}

function extractNamespace(key: string): string {
    const colonIdx = key.indexOf(':');
    return colonIdx > 0 ? key.slice(0, colonIdx).toLowerCase() : 'global';
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

class ServerCacheService {
    private store = new Map<string, CacheEntry<any>>();
    private inflight = new Map<string, Promise<any>>();
    private namespaceVersions = new Map<string, { ver: number; fetchedAt: number }>();
    private readonly MAX_ENTRIES = 500;
    private readonly VERSION_CACHE_TTL_MS = 2_000;

    private async getNamespaceVersion(ns: string): Promise<number> {
        const local = this.namespaceVersions.get(ns);
        const now = Date.now();
        if (local && now - local.fetchedAt < this.VERSION_CACHE_TTL_MS) {
            return local.ver;
        }
        if (redisClient.isConfigured()) {
            const verKey = `hms:${getHospitalCacheScope()}:ver:${ns}`;
            const raw = await redisClient.get(verKey);
            if (raw !== null) {
                const parsed = parseInt(raw, 10) || 1;
                this.namespaceVersions.set(ns, { ver: parsed, fetchedAt: now });
                return parsed;
            }
            const initialized = await redisClient.incr(verKey);
            if (initialized !== null) {
                this.namespaceVersions.set(ns, { ver: initialized, fetchedAt: now });
                return initialized;
            }
        }
        const fallbackVer = local?.ver ?? 1;
        this.namespaceVersions.set(ns, { ver: fallbackVer, fetchedAt: now });
        return fallbackVer;
    }

    private async buildRedisKey(key: string): Promise<string> {
        const ns = extractNamespace(key);
        const ver = await this.getNamespaceVersion(ns);
        return `hms:v1:${getHospitalCacheScope()}:${ns}:v${ver}:${key}`;
    }

    /**
     * Get cached data or compute it with SWR, L1+L2 Redis, and stampede protection.
     */
    async getOrSet<T>(
        key: string,
        fetcher: () => Promise<T>,
        options: {
            freshTtlMs?: number;
            staleTtlMs?: number;
            forceFresh?: boolean;
            skipRedis?: boolean;
        } = {}
    ): Promise<T> {
        const freshTtlMs = options.freshTtlMs ?? 30_000;
        const staleTtlMs = options.staleTtlMs ?? 300_000;
        const now = Date.now();

        // 1. Check L1 in-memory cache first (<1ms)
        if (!options.forceFresh) {
            const entry = this.store.get(key);
            if (entry) {
                const age = now - entry.fetchedAt;
                if (age <= entry.freshTtlMs) {
                    return entry.data as T;
                }
                if (age <= entry.staleTtlMs) {
                    if (!this.inflight.has(key)) {
                        this.refreshInBackground(key, fetcher, freshTtlMs, staleTtlMs, options.skipRedis);
                    }
                    return entry.data as T;
                }
            }
        }

        // 2. Coalesce concurrent cold misses in this Node process
        const existingPromise = this.inflight.get(key);
        if (existingPromise && !options.forceFresh) {
            return existingPromise as Promise<T>;
        }

        const promise = (async () => {
            const useRedis = !options.skipRedis && redisClient.isConfigured();
            let redisKey = '';

            // 3. Check L2 Redis before hitting MySQL
            if (useRedis && !options.forceFresh) {
                redisKey = await this.buildRedisKey(key);
                const cachedJson = await redisClient.get(redisKey);
                if (cachedJson) {
                    try {
                        const envelope = JSON.parse(cachedJson) as { data: T; fetchedAt: number };
                        const age = Date.now() - envelope.fetchedAt;
                        this.set(key, envelope.data, freshTtlMs, staleTtlMs);
                        if (age <= freshTtlMs) {
                            return envelope.data;
                        }
                        if (age <= staleTtlMs) {
                            this.refreshInBackground(key, fetcher, freshTtlMs, staleTtlMs, options.skipRedis);
                            return envelope.data;
                        }
                    } catch {
                        // Corrupt JSON entry: proceed to fetch fresh
                    }
                }
            }

            // 4. Cross-process stampede protection using Redis SET NX PX lock
            let acquiredLock = false;
            const lockKey = useRedis ? `hms:${getHospitalCacheScope()}:lock:${key}` : '';
            if (useRedis && !options.forceFresh) {
                acquiredLock = await redisClient.setNxPx(lockKey, '1', 4_000);
                if (!acquiredLock) {
                    // Wait briefly for lock holder to populate Redis
                    for (let attempt = 0; attempt < 5; attempt++) {
                        await sleep(35 + Math.floor(Math.random() * 25));
                        if (!redisKey) redisKey = await this.buildRedisKey(key);
                        const populated = await redisClient.get(redisKey);
                        if (populated) {
                            try {
                                const envelope = JSON.parse(populated) as { data: T; fetchedAt: number };
                                this.set(key, envelope.data, freshTtlMs, staleTtlMs);
                                return envelope.data;
                            } catch {}
                        }
                    }
                }
            }

            // 5. Fetch from MySQL (primary source of truth)
            try {
                const data = await fetcher();
                this.set(key, data, freshTtlMs, staleTtlMs);
                if (useRedis) {
                    if (!redisKey) redisKey = await this.buildRedisKey(key);
                    const totalTtl = Math.max(freshTtlMs, staleTtlMs);
                    await redisClient.setPx(
                        redisKey,
                        JSON.stringify({ data, fetchedAt: Date.now() }),
                        totalTtl
                    );
                }
                return data;
            } finally {
                if (acquiredLock && lockKey) {
                    redisClient.del(lockKey).catch(() => {});
                }
            }
        })().finally(() => {
            if (this.inflight.get(key) === promise) {
                this.inflight.delete(key);
            }
        });

        this.inflight.set(key, promise);
        return promise;
    }

    private refreshInBackground<T>(
        key: string,
        fetcher: () => Promise<T>,
        freshTtlMs: number,
        staleTtlMs: number,
        skipRedis?: boolean
    ): void {
        const promise = fetcher()
            .then(async (data) => {
                this.set(key, data, freshTtlMs, staleTtlMs);
                if (!skipRedis && redisClient.isConfigured()) {
                    const redisKey = await this.buildRedisKey(key);
                    await redisClient.setPx(
                        redisKey,
                        JSON.stringify({ data, fetchedAt: Date.now() }),
                        Math.max(freshTtlMs, staleTtlMs)
                    );
                }
                return data;
            })
            .catch((err) => {
                console.warn(`[ServerCache] Background refresh failed for "${key}":`, err?.message || err);
            })
            .finally(() => {
                if (this.inflight.get(key) === promise) {
                    this.inflight.delete(key);
                }
            });

        this.inflight.set(key, promise);
    }

    set<T>(key: string, data: T, freshTtlMs = 30_000, staleTtlMs = 300_000): void {
        if (this.store.has(key)) {
            this.store.delete(key);
        } else if (this.store.size >= this.MAX_ENTRIES) {
            const oldestKey = this.store.keys().next().value;
            if (oldestKey !== undefined) {
                this.store.delete(oldestKey);
            }
        }
        this.store.set(key, {
            data,
            fetchedAt: Date.now(),
            freshTtlMs,
            staleTtlMs,
        });
    }

    invalidate(key: string): void {
        this.store.delete(key);
        if (redisClient.isConfigured()) {
            this.buildRedisKey(key)
                .then((rk) => redisClient.del(rk))
                .catch(() => {});
        }
    }

    invalidatePrefix(prefix: string): void {
        for (const k of Array.from(this.store.keys())) {
            if (k.startsWith(prefix)) {
                this.store.delete(k);
            }
        }
        const ns = extractNamespace(prefix.endsWith(':') ? prefix : `${prefix}:`);
        const cur = this.namespaceVersions.get(ns);
        this.namespaceVersions.set(ns, { ver: (cur?.ver ?? 1) + 1, fetchedAt: 0 });
        if (redisClient.isConfigured()) {
            const verKey = `hms:${getHospitalCacheScope()}:ver:${ns}`;
            redisClient.incr(verKey)
                .then((nextVer) => {
                    if (nextVer !== null) {
                        this.namespaceVersions.set(ns, { ver: nextVer, fetchedAt: Date.now() });
                    }
                })
                .catch(() => {});
        }
    }

    invalidateAll(): void {
        this.store.clear();
        this.namespaceVersions.clear();
    }

    getStats() {
        return {
            l1Entries: this.store.size,
            l1MaxEntries: this.MAX_ENTRIES,
            inflightCount: this.inflight.size,
            redis: redisClient.getMetrics(),
        };
    }
}

const globalForCache = globalThis as unknown as {
    __hmsServerCache?: ServerCacheService;
};

export const serverCache: ServerCacheService =
    globalForCache.__hmsServerCache || new ServerCacheService();

if (process.env.NODE_ENV !== 'production') {
    globalForCache.__hmsServerCache = serverCache;
}

/**
 * Automatically invalidates relevant cache prefixes across L1 + L2 Redis when a mutating API call succeeds.
 */
export function invalidateCacheForApiPath(pathname: string): void {
    const p = pathname.toLowerCase();
    if (p.includes('/api/ip/') || p.includes('/api/wards')) {
        serverCache.invalidatePrefix('ip:');
        serverCache.invalidatePrefix('wards:');
        serverCache.invalidatePrefix('master:');
        serverCache.invalidatePrefix('dashboard:');
        ipServerCache.invalidateAllAdmissionData();
        if (p.includes('/api/wards')) {
            ipServerCache.invalidateWardLookups();
        }
    }
    if (p.includes('/api/op/') || p.includes('/api/op-visits') || p.includes('/api/appointments')) {
        serverCache.invalidatePrefix('op:');
        serverCache.invalidatePrefix('dashboard:');
        ipServerCache.invalidateAllAdmissionData();
    }
    if (p.includes('/api/patients')) {
        serverCache.invalidatePrefix('patients:');
        serverCache.invalidatePrefix('dashboard:');
        ipServerCache.invalidateAllAdmissionData();
    }
    if (p.includes('/api/billing/') || p.includes('/api/bills') || p.includes('/api/payments')) {
        serverCache.invalidatePrefix('billing:');
        serverCache.invalidatePrefix('bills:');
        serverCache.invalidatePrefix('ip:');
        serverCache.invalidatePrefix('cashier:');
        serverCache.invalidatePrefix('dashboard:');
        ipServerCache.invalidateAllAdmissionData();
    }
    if (p.includes('/api/cashier/')) {
        serverCache.invalidatePrefix('cashier:');
        serverCache.invalidatePrefix('ip:');
        serverCache.invalidatePrefix('op:');
        serverCache.invalidatePrefix('dashboard:');
        ipServerCache.invalidateAllAdmissionData();
    }
    if (p.includes('/api/diagnostics') || p.includes('/api/admin/diagnostics')) {
        serverCache.invalidatePrefix('diagnostics:');
        serverCache.invalidatePrefix('op:');
        serverCache.invalidatePrefix('ip:');
        serverCache.invalidatePrefix('master:');
        serverCache.invalidatePrefix('dashboard:');
    }
    if (p.includes('/api/pharmacy/') || p.includes('/api/inventory/')) {
        serverCache.invalidatePrefix('pharmacy:');
        serverCache.invalidatePrefix('inventory:');
    }
    if (p.includes('/api/employees') || p.includes('/api/doctors')) {
        serverCache.invalidatePrefix('employees:');
        serverCache.invalidatePrefix('doctors:');
        serverCache.invalidatePrefix('dashboard:');
        ipServerCache.invalidateAllAdmissionData();
    }
    if (p.includes('/api/admin/departments') || p.includes('/api/admin/treatments') || p.includes('/api/admin/hospital-settings') || p.includes('/api/hospital/branding') || p.includes('/api/packages') || p.includes('/api/surgery-packages')) {
        serverCache.invalidatePrefix('master:');
        serverCache.invalidatePrefix('settings:');
    }
    if (p.includes('/api/admin/assets')) {
        serverCache.invalidatePrefix('cashier:');
        serverCache.invalidatePrefix('assets:');
    }
}
