/**
 * High-performance, O(1) master hospital data cache backed by ServerCacheService (L1 Memory + L2 Redis).
 *
 * Applicable for:
 *   - Hospital settings & branding
 *   - Doctor & employee directories
 *   - Wards, rooms, and bed configurations
 *   - Departments, treatments, and diagnostic master catalogs
 *
 * NOTE: DO NOT use for patient-specific clinical or financial data.
 */

import { serverCache } from '@/lib/services/server-cache.service';

interface CacheEntry<T> {
    data: T;
    expiresAt: number;
}

class MasterDataCache {
    private cache = new Map<string, CacheEntry<any>>();
    private readonly MAX_ENTRIES = 250;

    constructor() {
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
        if (this.cache.has(key)) {
            this.cache.delete(key);
        } else if (this.cache.size >= this.MAX_ENTRIES) {
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey !== undefined) this.cache.delete(oldestKey);
        }
        this.cache.set(key, {
            data,
            expiresAt: Date.now() + ttlMs,
        });
        serverCache.set(`master:${key}`, data, ttlMs, ttlMs * 3);
    }

    invalidate(prefixOrKey: string): void {
        for (const key of Array.from(this.cache.keys())) {
            if (key === prefixOrKey || key.startsWith(`${prefixOrKey}:`)) {
                this.cache.delete(key);
            }
        }
        serverCache.invalidatePrefix(`master:${prefixOrKey}`);
        serverCache.invalidate(`master:${prefixOrKey}`);
    }

    clear(): void {
        this.cache.clear();
        serverCache.invalidatePrefix('master:');
    }

    async getOrFetch<T>(key: string, fetcher: () => Promise<T>, ttlMs: number = 60000): Promise<T> {
        return serverCache.getOrSet(`master:${key}`, async () => {
            const fresh = await fetcher();
            this.set<T>(key, fresh, ttlMs);
            return fresh;
        }, { freshTtlMs: ttlMs, staleTtlMs: ttlMs * 3 });
    }
}

export const masterCache = new MasterDataCache();
