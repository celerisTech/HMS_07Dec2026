// lib/services/store.service.ts

/**
 * Global In-Memory Store Service.
 * Provides instant access to system-wide data across navigation.
 * Implements a simple cache with Time-To-Live (TTL) for auto-refreshing.
 */

type CacheKey = 'patients' | 'opVisits' | 'admissions' | 'analytics' | 'wards' | string;

interface CacheItem<T> {
  data: T;
  timestamp: number;
  ttl: number; // in milliseconds
}

class StoreService {
  private static instance: StoreService;
  private cache: Map<CacheKey, CacheItem<any>> = new Map();
  private DEFAULT_TTL = 300000; // 5 minutes default

  private constructor() {}

  public static getInstance(): StoreService {
    if (!StoreService.instance) {
      StoreService.instance = new StoreService();
    }
    return StoreService.instance;
  }

  /**
   * Set data into the store.
   */
  public set<T>(key: CacheKey, data: T, ttl: number = this.DEFAULT_TTL): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    });
  }

  /**
   * Get data from the store. 
   * Returns null if not found or expired (if strict mode is on).
   */
  public get<T>(key: CacheKey, strict: boolean = false): T | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (strict && Date.now() - item.timestamp > item.ttl) {
      return null;
    }

    return item.data as T;
  }

  /**
   * Check if data exists for a key.
   */
  public has(key: CacheKey): boolean {
    return this.cache.has(key);
  }

  /**
   * Check if data for a key is stale (older than TTL).
   */
  public isStale(key: CacheKey): boolean {
    const item = this.cache.get(key);
    if (!item) return true;
    return Date.now() - item.timestamp > item.ttl;
  }

  /**
   * Clear specific key or total cache.
   */
  public clear(key?: CacheKey): void {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }

  public clearStartsWith(prefix: string): void {
    for (const key of Array.from(this.cache.keys())) {
      if (typeof key === 'string' && key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  public remove(key: CacheKey): void {
    this.clear(key);
  }

  public delete(key: CacheKey): void {
    this.clear(key);
  }

  /**
   * Helper to update specific items in a collection (e.g., updating one patient in the list).
   */
  public updateInList<T extends { id: string }>(key: CacheKey, updatedItem: T): void {
    const list = this.get<T[]>(key);
    if (!list) return;

    const newList = list.map(item => item.id === updatedItem.id ? updatedItem : item);
    this.set(key, newList);
  }
}

export const hmsStore = StoreService.getInstance();
