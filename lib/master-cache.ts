/**
 * High-performance, O(1) in-memory cache for rarely-changing master hospital data [Phase 8]
 *
 * Applicable for:
 *   - Hospital settings & branding
 *   - Doctor & employee directories
 *   - Wards, rooms, and bed configurations
 *   - Departments and diagnostic master catalogs
 *
 * NOTE: DO NOT use for patient-specific clinical or financial data.
 */

interface CacheEntry<T> {
    data: T;
    expiresAt: number;
}

class MasterDataCache {
    private cache = new Map<string, CacheEntry<any>>();

    constructor() {
        // Periodic cleanup every 60s to maintain flat memory profile
        if (typeof setInterval !== 'undefined') {
            const timer = setInterval(() => {
                const now = Date.now();
                for (const [key, entry] of this.cache.entries()) {
                    if (now > entry.expiresAt) {
                        this.cache.delete(key);
                    }
                }
            }, 60000);
            if (timer && typeof timer.unref === 'function') {
                timer.unref();
            }
        }
    }

    get<T>(key: string): T | null {
        const entry = this.cache.get(key);
        if (!entry) return null;
        if (Date.now() > entry.expiresAt) {
            this.cache.delete(key);
            return null;
        }
        return entry.data as T;
    }

    set<T>(key: string, data: T, ttlMs: number = 60000): void {
        this.cache.set(key, {
            data,
            expiresAt: Date.now() + ttlMs,
        });
    }

    invalidate(prefixOrKey: string): void {
        for (const key of this.cache.keys()) {
            if (key === prefixOrKey || key.startsWith(`${prefixOrKey}:`)) {
                this.cache.delete(key);
            }
        }
    }

    clear(): void {
        this.cache.clear();
    }

    async getOrFetch<T>(key: string, fetcher: () => Promise<T>, ttlMs: number = 60000): Promise<T> {
        const cached = this.get<T>(key);
        if (cached !== null) {
            return cached;
        }
        const fresh = await fetcher();
        this.set<T>(key, fresh, ttlMs);
        return fresh;
    }
}

export const masterCache = new MasterDataCache();
